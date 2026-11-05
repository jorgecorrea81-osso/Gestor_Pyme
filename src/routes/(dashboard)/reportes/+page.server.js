import { CATALOGO_REPORTES } from '#lib/server/reportes/index.js';
import { mesActualISO } from '#lib/server/reportes/fechas.js';
import { prisma } from '#lib/server/prisma';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const clientes = await prisma.cliente.findMany({
		where: { activo: true },
		select: { id: true, nombre: true, empresa: true },
		orderBy: { nombre: 'asc' }
	});

	return {
		reportes: CATALOGO_REPORTES,
		clientes,
		periodo: mesActualISO()
	};
}
