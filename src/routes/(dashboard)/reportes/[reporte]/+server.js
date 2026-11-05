import { error } from '@sveltejs/kit';
import { generarArchivoReporte } from '#lib/server/reportes/index.js';

/** @type {import('./$types').RequestHandler} */
export async function GET({ params, url }) {
	try {
		const archivo = await generarArchivoReporte(params.reporte, url.searchParams);
		const nombre = archivo.filename.replace(/["\r\n\\]/g, '');
		return new Response(archivo.body, {
			headers: {
				'Content-Type': archivo.contentType,
				'Content-Disposition': `attachment; filename="${nombre}"`
			}
		});
	} catch (causa) {
		if (causa && typeof causa === 'object' && 'status' in causa) throw causa;
		console.error('[reportes] Error al generar:', causa);
		error(500, 'No se pudo generar el reporte');
	}
}
