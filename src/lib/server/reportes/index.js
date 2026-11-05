import { error } from '@sveltejs/kit';
import { reporteCobranza } from '#lib/server/reportes/cobranza.js';
import { reporteClientesAtrasados } from '#lib/server/reportes/clientes-atrasados.js';
import { reporteCotizacionesVencer } from '#lib/server/reportes/cotizaciones-vencer.js';
import { reporteEstadoCuenta } from '#lib/server/reportes/estado-cuenta.js';
import { reporteFacturacionMes } from '#lib/server/reportes/facturacion-mes.js';
import { parseFiltrosReporte, textoFiltrosAplicados } from '#lib/server/reportes/filtros.js';
import { generarCsv } from '#lib/server/reportes/csv.js';
import { generarExcel } from '#lib/server/reportes/excel.js';
import { stampArchivo } from '#lib/server/reportes/fechas.js';
import { generarPdf } from '#lib/server/reportes/pdf.js';
import { reportePagosRecibidos } from '#lib/server/reportes/pagos-recibidos.js';
import { reporteSaldosFavor } from '#lib/server/reportes/saldos-favor.js';
import { reporteStatusCotizaciones } from '#lib/server/reportes/status-cotizaciones.js';
import { prisma } from '#lib/server/prisma';

/** @typedef {{
 *   id: string,
 *   titulo: string,
 *   descripcion: string,
 *   filtros: ('fechas' | 'cliente' | 'estado' | 'clienteObligatorio')[],
 *   exigirCliente?: boolean
 * }} MetaReporte */

/** @type {MetaReporte[]} */
export const CATALOGO_REPORTES = [
	{
		id: 'cobranza',
		titulo: 'Cobranza pendiente',
		descripcion: 'Facturas con saldo y su antigüedad (0–30, 31–60, 61–90, +90), con totales por rango.',
		filtros: ['cliente']
	},
	{
		id: 'status-cotizaciones',
		titulo: 'Status de cotizaciones',
		descripcion: 'Listado de cotizaciones del periodo con estado, totales y resumen por estado.',
		filtros: ['fechas', 'cliente', 'estado']
	},
	{
		id: 'clientes-atrasados',
		titulo: 'Clientes con pagos atrasados',
		descripcion: 'Clientes con facturas de más de 30 días con saldo, ordenados por saldo vencido.',
		filtros: ['cliente']
	},
	{
		id: 'estado-cuenta',
		titulo: 'Estado de cuenta por cliente',
		descripcion: 'Saldo inicial, movimientos (cargos y abonos) y saldo a favor del cliente elegido.',
		filtros: ['fechas', 'clienteObligatorio'],
		exigirCliente: true
	},
	{
		id: 'pagos-recibidos',
		titulo: 'Pagos recibidos',
		descripcion: 'Pagos del periodo con método, referencia, cotización y total del periodo.',
		filtros: ['fechas', 'cliente']
	},
	{
		id: 'facturacion-mes',
		titulo: 'Facturación por mes',
		descripcion: 'Cantidad de facturas, monto facturado, cobrado y diferencia por mes del periodo.',
		filtros: ['fechas']
	},
	{
		id: 'saldos-favor',
		titulo: 'Saldos a favor',
		descripcion: 'Clientes con crédito disponible (pagos aún no aplicados a facturas).',
		filtros: ['cliente']
	},
	{
		id: 'cotizaciones-vencer',
		titulo: 'Cotizaciones por vencer',
		descripcion: 'ENVIADAS o APROBADAS con vencimiento en los próximos 15 días.',
		filtros: ['cliente']
	}
];

/**
 * @param {string} id
 */
export function metaReporte(id) {
	return CATALOGO_REPORTES.find((item) => item.id === id) ?? null;
}

/**
 * @param {string} id
 * @param {ReturnType<typeof parseFiltrosReporte>} filtros
 */
async function ejecutarConsulta(id, filtros) {
	switch (id) {
		case 'cobranza':
			return reporteCobranza(filtros);
		case 'status-cotizaciones':
			return reporteStatusCotizaciones(filtros);
		case 'clientes-atrasados':
			return reporteClientesAtrasados(filtros);
		case 'estado-cuenta':
			return reporteEstadoCuenta({ ...filtros, clienteId: filtros.clienteId });
		case 'pagos-recibidos':
			return reportePagosRecibidos(filtros);
		case 'facturacion-mes':
			return reporteFacturacionMes(filtros);
		case 'saldos-favor':
			return reporteSaldosFavor(filtros);
		case 'cotizaciones-vencer':
			return reporteCotizacionesVencer(filtros);
		default:
			error(404, 'Reporte no encontrado');
	}
}

/**
 * @param {string} reporteId
 * @param {URLSearchParams} searchParams
 */
export async function generarArchivoReporte(reporteId, searchParams) {
	const meta = metaReporte(reporteId);
	if (!meta) error(404, 'Reporte no encontrado');

	const filtros = parseFiltrosReporte(searchParams, { exigirCliente: meta.exigirCliente });

	/** @type {string | undefined} */
	let clienteNombre;
	if (filtros.clienteId) {
		const cliente = await prisma.cliente.findUnique({
			where: { id: filtros.clienteId },
			select: { nombre: true, empresa: true }
		});
		if (!cliente) error(400, 'Cliente no válido');
		clienteNombre = cliente.empresa ? `${cliente.nombre} · ${cliente.empresa}` : cliente.nombre;
	}

	const reporte = await ejecutarConsulta(reporteId, filtros);
	const filtrosTexto = textoFiltrosAplicados({
		desde: filtros.desde,
		hasta: filtros.hasta,
		clienteId: filtros.clienteId,
		estado: filtros.estado,
		clienteNombre
	});

	const fecha = stampArchivo();
	const base = `${reporte.archivo}-${fecha}`;

	if (filtros.formato === 'csv') {
		const body = generarCsv(reporte, filtrosTexto);
		return {
			body,
			filename: `${base}.csv`,
			contentType: 'text/csv; charset=utf-8'
		};
	}
	if (filtros.formato === 'pdf') {
		const body = await generarPdf(reporte, filtrosTexto);
		return {
			body,
			filename: `${base}.pdf`,
			contentType: 'application/pdf'
		};
	}

	const body = await generarExcel(reporte, filtrosTexto);
	return {
		body,
		filename: `${base}.xlsx`,
		contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
	};
}
