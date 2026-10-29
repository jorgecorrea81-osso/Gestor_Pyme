import { createClient } from '@supabase/supabase-js';
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from '$app/env/private';
import {
	MAX_ARCHIVOS_CLIENTE,
	MAX_TAMANO_ARCHIVO,
	mimePermitido,
	rutaArchivo,
	tipoDocumentoValido
} from '#lib/archivos-cliente';
import { prisma } from '#lib/server/prisma';

const BUCKET = 'documentos-clientes';

function storage() {
	if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
		throw new Error('Falta la configuración de Supabase');
	}
	return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});
}

/**
 * @param {FormData} formData
 * @param {number} existentes
 * @returns {{ ok: true, archivos: { file: File, tipo: string, mime: string }[] } | { ok: false, error: string }}
 */
export function leerArchivos(formData, existentes) {
	const files = formData
		.getAll('archivo')
		.filter((item) => item instanceof File && item.name.trim() !== '' && item.size > 0);
	const tipos = formData.getAll('tipo').map((item) => String(item));

	if (files.length === 0) return { ok: true, archivos: [] };
	if (files.length !== tipos.length) {
		return { ok: false, error: 'Indica el tipo de cada archivo.' };
	}
	if (existentes + files.length > MAX_ARCHIVOS_CLIENTE) {
		return { ok: false, error: 'Solo se permiten 5 archivos en total.' };
	}

	/** @type {{ file: File, tipo: string, mime: string }[]} */
	const archivos = [];
	for (let indice = 0; indice < files.length; indice += 1) {
		const file = /** @type {File} */ (files[indice]);
		const tipo = tipos[indice] ?? '';
		if (!tipoDocumentoValido(tipo)) {
			return { ok: false, error: 'Indica el tipo de cada archivo.' };
		}
		const mime = mimePermitido(file);
		if (!mime) {
			return { ok: false, error: `${file.name} no es PDF, JPG ni PNG.` };
		}
		if (file.size > MAX_TAMANO_ARCHIVO) {
			return { ok: false, error: `${file.name} supera los 5 MB.` };
		}
		archivos.push({ file, tipo, mime });
	}

	return { ok: true, archivos };
}

/**
 * @param {string} clienteId
 * @param {{ file: File, tipo: string, mime: string }} archivo
 */
async function subirUno(clienteId, archivo) {
	const ruta = rutaArchivo(clienteId, archivo.file.name);
	const contenido = Buffer.from(await archivo.file.arrayBuffer());
	const cliente = storage();
	const subida = await cliente.storage.from(BUCKET).upload(ruta, contenido, {
		contentType: archivo.mime,
		upsert: false
	});
	if (subida.error) throw new Error(subida.error.message);

	try {
		await prisma.archivoCliente.create({
			data: {
				clienteId,
				tipo: archivo.tipo,
				nombreOriginal: archivo.file.name,
				ruta,
				tamano: archivo.file.size,
				mimeType: archivo.mime
			}
		});
	} catch (error) {
		await cliente.storage.from(BUCKET).remove([ruta]);
		throw error;
	}
}

/**
 * El cliente ya existe. Cada fallo se reporta y no borra lo ya guardado.
 * @param {string} clienteId
 * @param {{ file: File, tipo: string, mime: string }[]} archivos
 */
export async function subirArchivosCliente(clienteId, archivos) {
	/** @type {string[]} */
	const fallos = [];
	for (const archivo of archivos) {
		try {
			await subirUno(clienteId, archivo);
		} catch (error) {
			console.error(
				'[archivos] No se pudo subir',
				archivo.file.name,
				error instanceof Error ? error.message : 'error'
			);
			fallos.push(archivo.file.name);
		}
	}
	return fallos;
}

/** @param {string} ruta */
export async function enlaceFirmado(ruta) {
	const { data, error } = await storage().storage.from(BUCKET).createSignedUrl(ruta, 60 * 5);
	if (error || !data?.signedUrl) {
		throw new Error(error?.message || 'No se pudo preparar el archivo');
	}
	return data.signedUrl;
}

/** @param {{ id: string, ruta: string }} archivo */
export async function eliminarArchivoGuardado(archivo) {
	const { error } = await storage().storage.from(BUCKET).remove([archivo.ruta]);
	if (error) throw new Error(error.message);
	await prisma.archivoCliente.delete({ where: { id: archivo.id } });
}
