import { RANGOS_ANTIGUEDAD, etiquetaAntiguedad, rangoAntiguedad } from '#lib/antiguedad';
import { redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';
import { ESTADOS_CUENTA, desgloseSaldo, saldosCartera } from '#lib/server/saldo';
import { diasTranscurridos } from '#lib/server/reportes/fechas.js';

/**
 * Cobranza pendiente (antigüedad), misma lógica de saldo que Cobranza.
 * @param {{ desdeDate: Date, hastaDate: Date, clienteId?: string }} filtros
 */
export async function reporteCobranza(filtros) {
	const cotizaciones = await prisma.cotizacion.findMany({
		where: {
			estado: { in: ESTADOS_CUENTA },
			...(filtros.clienteId ? { clienteId: filtros.clienteId } : {})
		},
		select: {
			id: true,
			numero: true,
			fecha: true,
			facturaFolio: true,
			fechaFactura: true,
			total: true,
			cliente: { select: { id: true, nombre: true, empresa: true } },
			aplicaciones: { select: { monto: true } }
		}
	});

	const saldos = saldosCartera(cotizaciones);
	const filas = cotizaciones
		.map((cotizacion) => {
			const ajuste = saldos.get(cotizacion.id) ?? desgloseSaldo(cotizacion);
			const total = redondear(Number(cotizacion.total));
			const { pagado, saldoPendiente } = ajuste;
			const dias = diasTranscurridos(cotizacion.fecha);
			const fechaFactura = cotizacion.fechaFactura ?? cotizacion.fecha;
			return {
				cliente: cotizacion.cliente.empresa
					? `${cotizacion.cliente.nombre} · ${cotizacion.cliente.empresa}`
					: cotizacion.cliente.nombre,
				numero: cotizacion.numero,
				factura: cotizacion.facturaFolio || '—',
				fechaFactura,
				dias,
				total,
				pagado,
				saldo: saldoPendiente,
				rango: rangoAntiguedad(dias),
				rangoEtiqueta: etiquetaAntiguedad(rangoAntiguedad(dias))
			};
		})
		.filter((fila) => fila.saldo > 0)
		.sort((a, b) => b.dias - a.dias || a.numero.localeCompare(b.numero));

	const totalesPorRango = RANGOS_ANTIGUEDAD.map((rango) => {
		const delRango = filas.filter((fila) => fila.rango === rango.clave);
		return {
			rango: rango.etiqueta,
			cantidad: delRango.length,
			saldo: redondear(delRango.reduce((suma, fila) => suma + fila.saldo, 0))
		};
	});

	const totalGeneral = redondear(filas.reduce((suma, fila) => suma + fila.saldo, 0));

	return {
		titulo: 'Cobranza pendiente',
		archivo: 'cobranza',
		columnas: [
			{ key: 'cliente', header: 'Cliente', tipo: 'texto' },
			{ key: 'numero', header: 'Cotización', tipo: 'texto' },
			{ key: 'factura', header: 'Factura / UUID', tipo: 'texto' },
			{ key: 'fechaFactura', header: 'Fecha factura', tipo: 'fecha' },
			{ key: 'dias', header: 'Días vencidos', tipo: 'numero' },
			{ key: 'total', header: 'Total', tipo: 'moneda' },
			{ key: 'pagado', header: 'Pagado', tipo: 'moneda' },
			{ key: 'saldo', header: 'Saldo', tipo: 'moneda' },
			{ key: 'rangoEtiqueta', header: 'Antigüedad', tipo: 'texto' }
		],
		filas,
		resumen: [
			...totalesPorRango.map((item) => ({
				etiqueta: item.rango,
				cantidad: item.cantidad,
				monto: item.saldo
			})),
			{ etiqueta: 'Total general', cantidad: filas.length, monto: totalGeneral, fuerte: true }
		],
		landscape: true
	};
}
