import { redondear } from '#lib/cotizacion';
import { etiquetaEstado } from '#lib/formato';
import { prisma } from '#lib/server/prisma';
import { aISO, inicioDiaUTC } from '#lib/server/reportes/fechas.js';

/**
 * ENVIADAS o APROBADAS con vencimiento en los próximos 15 días.
 * @param {{ clienteId?: string }} filtros
 */
export async function reporteCotizacionesVencer(filtros) {
	const hoy = inicioDiaUTC(new Date());
	const limite = new Date(hoy);
	limite.setUTCDate(limite.getUTCDate() + 15);
	limite.setUTCHours(23, 59, 59, 999);

	const cotizaciones = await prisma.cotizacion.findMany({
		where: {
			estado: { in: ['ENVIADA', 'APROBADA'] },
			vencimiento: { gte: hoy, lte: limite },
			...(filtros.clienteId ? { clienteId: filtros.clienteId } : {})
		},
		select: {
			numero: true,
			fecha: true,
			vencimiento: true,
			estado: true,
			total: true,
			cliente: { select: { nombre: true, empresa: true, correo: true, telefono: true } }
		},
		orderBy: [{ vencimiento: 'asc' }, { numero: 'asc' }]
	});

	const filas = cotizaciones.map((cotizacion) => {
		const vencimiento = cotizacion.vencimiento;
		const dias =
			vencimiento == null
				? 0
				: Math.max(
						0,
						Math.round(
							(Date.UTC(
								vencimiento.getUTCFullYear(),
								vencimiento.getUTCMonth(),
								vencimiento.getUTCDate()
							) -
								hoy.getTime()) /
								86400000
						)
					);
		return {
			numero: cotizacion.numero,
			cliente: cotizacion.cliente.empresa
				? `${cotizacion.cliente.nombre} · ${cotizacion.cliente.empresa}`
				: cotizacion.cliente.nombre,
			correo: cotizacion.cliente.correo,
			telefono: cotizacion.cliente.telefono || '—',
			fecha: cotizacion.fecha,
			vencimiento: cotizacion.vencimiento,
			diasRestantes: dias,
			estado: etiquetaEstado(cotizacion.estado),
			total: redondear(Number(cotizacion.total))
		};
	});

	return {
		titulo: 'Cotizaciones por vencer',
		archivo: 'cotizaciones-vencer',
		columnas: [
			{ key: 'numero', header: 'Número', tipo: 'texto' },
			{ key: 'cliente', header: 'Cliente', tipo: 'texto' },
			{ key: 'correo', header: 'Correo', tipo: 'texto' },
			{ key: 'telefono', header: 'Teléfono', tipo: 'texto' },
			{ key: 'fecha', header: 'Fecha', tipo: 'fecha' },
			{ key: 'vencimiento', header: 'Vencimiento', tipo: 'fecha' },
			{ key: 'diasRestantes', header: 'Días restantes', tipo: 'numero' },
			{ key: 'estado', header: 'Estado', tipo: 'texto' },
			{ key: 'total', header: 'Total', tipo: 'moneda' }
		],
		filas,
		resumen: [
			{
				etiqueta: `Ventana ${aISO(hoy)} a ${aISO(limite)}`,
				cantidad: filas.length,
				monto: redondear(filas.reduce((suma, fila) => suma + fila.total, 0)),
				fuerte: true
			}
		],
		landscape: false
	};
}
