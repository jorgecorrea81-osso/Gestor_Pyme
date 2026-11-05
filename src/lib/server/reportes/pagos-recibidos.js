import { etiquetaMetodo, redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';

/**
 * @param {{ desdeDate: Date, hastaDate: Date, clienteId?: string }} filtros
 */
export async function reportePagosRecibidos(filtros) {
	const pagos = await prisma.pago.findMany({
		where: {
			fecha: { gte: filtros.desdeDate, lte: filtros.hastaDate },
			...(filtros.clienteId ? { clienteId: filtros.clienteId } : {})
		},
		select: {
			fecha: true,
			monto: true,
			metodo: true,
			referencia: true,
			cliente: { select: { nombre: true, empresa: true } },
			cotizacion: { select: { numero: true, facturaFolio: true } }
		},
		orderBy: [{ fecha: 'asc' }, { creadoEn: 'asc' }]
	});

	const filas = pagos.map((pago) => ({
		fecha: pago.fecha,
		cliente: pago.cliente.empresa
			? `${pago.cliente.nombre} · ${pago.cliente.empresa}`
			: pago.cliente.nombre,
		cotizacion: pago.cotizacion?.numero || '—',
		factura: pago.cotizacion?.facturaFolio || '—',
		metodo: etiquetaMetodo(pago.metodo),
		referencia: pago.referencia || '—',
		monto: redondear(Number(pago.monto))
	}));

	const total = redondear(filas.reduce((suma, fila) => suma + fila.monto, 0));

	return {
		titulo: 'Pagos recibidos',
		archivo: 'pagos-recibidos',
		columnas: [
			{ key: 'fecha', header: 'Fecha', tipo: 'fecha' },
			{ key: 'cliente', header: 'Cliente', tipo: 'texto' },
			{ key: 'cotizacion', header: 'Cotización', tipo: 'texto' },
			{ key: 'factura', header: 'Factura', tipo: 'texto' },
			{ key: 'metodo', header: 'Método', tipo: 'texto' },
			{ key: 'referencia', header: 'Referencia', tipo: 'texto' },
			{ key: 'monto', header: 'Monto', tipo: 'moneda' }
		],
		filas,
		resumen: [{ etiqueta: 'Total del periodo', cantidad: filas.length, monto: total, fuerte: true }],
		landscape: false
	};
}
