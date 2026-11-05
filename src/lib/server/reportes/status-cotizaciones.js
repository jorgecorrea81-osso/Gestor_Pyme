import { redondear } from '#lib/cotizacion';
import { etiquetaEstado } from '#lib/formato';
import { prisma } from '#lib/server/prisma';

/**
 * @param {{ desdeDate: Date, hastaDate: Date, clienteId?: string, estado?: string }} filtros
 */
export async function reporteStatusCotizaciones(filtros) {
	const cotizaciones = await prisma.cotizacion.findMany({
		where: {
			fecha: { gte: filtros.desdeDate, lte: filtros.hastaDate },
			...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
			...(filtros.estado ? { estado: /** @type {import('@prisma/client').EstadoCot} */ (filtros.estado) } : {})
		},
		select: {
			numero: true,
			fecha: true,
			vencimiento: true,
			estado: true,
			total: true,
			cliente: { select: { nombre: true, empresa: true } },
			historial: {
				orderBy: { creadoEn: 'desc' },
				take: 1,
				select: { creadoEn: true, estadoNuevo: true }
			}
		},
		orderBy: [{ fecha: 'desc' }, { numero: 'desc' }]
	});

	const filas = cotizaciones.map((cotizacion) => ({
		numero: cotizacion.numero,
		cliente: cotizacion.cliente.empresa
			? `${cotizacion.cliente.nombre} · ${cotizacion.cliente.empresa}`
			: cotizacion.cliente.nombre,
		fecha: cotizacion.fecha,
		vencimiento: cotizacion.vencimiento,
		estado: etiquetaEstado(cotizacion.estado),
		estadoClave: cotizacion.estado,
		total: redondear(Number(cotizacion.total)),
		ultimoCambio: cotizacion.historial[0]?.creadoEn ?? cotizacion.fecha
	}));

	/** @type {Map<string, { etiqueta: string, cantidad: number, monto: number }>} */
	const porEstado = new Map();
	for (const fila of filas) {
		const actual = porEstado.get(fila.estadoClave) ?? {
			etiqueta: fila.estado,
			cantidad: 0,
			monto: 0
		};
		actual.cantidad += 1;
		actual.monto = redondear(actual.monto + fila.total);
		porEstado.set(fila.estadoClave, actual);
	}

	return {
		titulo: 'Status de cotizaciones',
		archivo: 'status-cotizaciones',
		columnas: [
			{ key: 'numero', header: 'Número', tipo: 'texto' },
			{ key: 'cliente', header: 'Cliente', tipo: 'texto' },
			{ key: 'fecha', header: 'Fecha', tipo: 'fecha' },
			{ key: 'vencimiento', header: 'Vencimiento', tipo: 'fecha' },
			{ key: 'estado', header: 'Estado', tipo: 'texto' },
			{ key: 'total', header: 'Total', tipo: 'moneda' },
			{ key: 'ultimoCambio', header: 'Último cambio', tipo: 'fecha' }
		],
		filas,
		resumen: [...porEstado.values()]
			.sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, 'es'))
			.map((item) => ({
				etiqueta: item.etiqueta,
				cantidad: item.cantidad,
				monto: item.monto
			}))
			.concat([
				{
					etiqueta: 'Total',
					cantidad: filas.length,
					monto: redondear(filas.reduce((suma, fila) => suma + fila.total, 0)),
					fuerte: true
				}
			]),
		landscape: false
	};
}
