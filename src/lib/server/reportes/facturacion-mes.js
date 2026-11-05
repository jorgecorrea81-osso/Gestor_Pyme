import { redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';
import { ESTADOS_CUENTA, desgloseSaldo } from '#lib/server/saldo';

/**
 * @param {{ desdeDate: Date, hastaDate: Date }} filtros
 */
export async function reporteFacturacionMes(filtros) {
	const facturas = await prisma.cotizacion.findMany({
		where: {
			estado: { in: ESTADOS_CUENTA },
			OR: [
				{ fechaFactura: { gte: filtros.desdeDate, lte: filtros.hastaDate } },
				{ fechaFactura: null, fecha: { gte: filtros.desdeDate, lte: filtros.hastaDate } }
			]
		},
		select: {
			fecha: true,
			fechaFactura: true,
			total: true,
			aplicaciones: { select: { monto: true } }
		}
	});

	/** @type {Map<string, { mes: string, mesClave: string, facturas: number, facturado: number, cobrado: number, diferencia: number }>} */
	const porMes = new Map();

	for (const factura of facturas) {
		const fecha = factura.fechaFactura ?? factura.fecha;
		const anio = fecha.getUTCFullYear();
		const mesNum = fecha.getUTCMonth() + 1;
		const clave = `${anio}-${String(mesNum).padStart(2, '0')}`;
		const etiqueta = new Intl.DateTimeFormat('es-MX', {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		}).format(fecha);
		const desglose = desgloseSaldo(factura);
		const actual = porMes.get(clave) ?? {
			mes: etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1),
			mesClave: clave,
			facturas: 0,
			facturado: 0,
			cobrado: 0,
			diferencia: 0
		};
		actual.facturas += 1;
		actual.facturado = redondear(actual.facturado + desglose.total);
		actual.cobrado = redondear(actual.cobrado + desglose.pagado);
		actual.diferencia = redondear(actual.facturado - actual.cobrado);
		porMes.set(clave, actual);
	}

	const filas = [...porMes.values()].sort((a, b) => a.mesClave.localeCompare(b.mesClave));

	return {
		titulo: 'Facturación por mes',
		archivo: 'facturacion-mes',
		columnas: [
			{ key: 'mes', header: 'Mes', tipo: 'texto' },
			{ key: 'facturas', header: 'Facturas', tipo: 'numero' },
			{ key: 'facturado', header: 'Monto facturado', tipo: 'moneda' },
			{ key: 'cobrado', header: 'Monto cobrado', tipo: 'moneda' },
			{ key: 'diferencia', header: 'Diferencia', tipo: 'moneda' }
		],
		filas,
		resumen: [
			{
				etiqueta: 'Total',
				cantidad: filas.reduce((suma, fila) => suma + fila.facturas, 0),
				monto: redondear(filas.reduce((suma, fila) => suma + fila.facturado, 0)),
				fuerte: true
			}
		],
		landscape: false
	};
}
