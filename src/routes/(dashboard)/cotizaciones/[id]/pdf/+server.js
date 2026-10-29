import { error, redirect } from '@sveltejs/kit';
import { generarPdfCotizacion } from '#lib/server/pdf-cotizacion';
import { prisma } from '#lib/server/prisma';

/** @type {import('./$types').RequestHandler} */
export async function GET({ locals, params }) {
	const auth = typeof locals.auth === 'function' ? locals.auth() : null;
	const userId = locals.userId ?? auth?.userId ?? null;
	if (!userId) redirect(307, '/sign-in');

	const cotizacion = await prisma.cotizacion.findUnique({
		where: { id: params.id },
		include: {
			cliente: true,
			conceptos: { orderBy: { id: 'asc' } }
		}
	});
	if (!cotizacion) error(404, 'Cotización no encontrada');

	const pdf = await generarPdfCotizacion(cotizacion);
	const archivo = `${cotizacion.numero}.pdf`.replace(/["\r\n\\]/g, '');

	return new Response(pdf, {
		headers: {
			'Content-Type': 'application/pdf',
			'Content-Disposition': `inline; filename="${archivo}"`
		}
	});
}
