import { error, redirect } from '@sveltejs/kit';
import { enlaceFirmado } from '#lib/server/archivos';
import { prisma } from '#lib/server/prisma';

/** @type {import('./$types').RequestHandler} */
export async function GET({ locals, params }) {
	const auth = typeof locals.auth === 'function' ? locals.auth() : null;
	const userId = locals.userId ?? auth?.userId ?? null;
	if (!userId) redirect(307, '/sign-in');

	const archivo = await prisma.archivoCliente.findFirst({
		where: { id: params.archivoId, clienteId: params.id }
	});
	if (!archivo) error(404, 'Documento no encontrado');

	let url = '';
	try {
		url = await enlaceFirmado(archivo.ruta);
	} catch (causa) {
		console.error('[archivos] No se pudo firmar', causa instanceof Error ? causa.message : 'error');
		error(500, 'No se pudo preparar el documento');
	}

	redirect(303, url);
}
