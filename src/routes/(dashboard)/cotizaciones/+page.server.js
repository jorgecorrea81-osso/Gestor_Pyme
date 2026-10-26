import { prisma } from '#lib/server/prisma';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const cotizaciones = await prisma.cotizacion.findMany({
		include: { cliente: true },
		orderBy: { fecha: 'desc' }
	});

	return {
		cotizaciones: cotizaciones.map((cotizacion) => ({
			id: cotizacion.id,
			numero: cotizacion.numero,
			clienteId: cotizacion.clienteId,
			fecha: cotizacion.fecha.toISOString(),
			vencimiento: cotizacion.vencimiento ? cotizacion.vencimiento.toISOString() : null,
			total: Number(cotizacion.total),
			estado: cotizacion.estado,
			cliente: {
				id: cotizacion.cliente.id,
				nombre: cotizacion.cliente.nombre,
				empresa: cotizacion.cliente.empresa
			}
		}))
	};
}
