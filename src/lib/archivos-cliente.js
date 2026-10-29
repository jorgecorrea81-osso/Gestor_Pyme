export const MAX_ARCHIVOS_CLIENTE = 5;
export const MAX_TAMANO_ARCHIVO = 5 * 1024 * 1024;

export const TIPOS_DOCUMENTO = [
	{ value: 'CONSTANCIA_SITUACION_FISCAL', label: 'Constancia de Situación Fiscal' },
	{ value: 'OPINION_CUMPLIMIENTO', label: 'Opinión de Cumplimiento' },
	{ value: 'COMPROBANTE_DOMICILIO', label: 'Comprobante de Domicilio' },
	{ value: 'IDENTIFICACION_OFICIAL', label: 'Identificación Oficial' },
	{ value: 'ESCRITURA_CONSTITUTIVA', label: 'Escritura Constitutiva' },
	{ value: 'OTRO', label: 'Otro' }
];

const TIPOS = new Set(TIPOS_DOCUMENTO.map((tipo) => tipo.value));

const MIME_POR_EXTENSION = {
	pdf: 'application/pdf',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png'
};

/** @param {string} tipo */
export function etiquetaTipo(tipo) {
	return TIPOS_DOCUMENTO.find((item) => item.value === tipo)?.label ?? tipo;
}

/** @param {string} tipo */
export function tipoDocumentoValido(tipo) {
	return TIPOS.has(tipo);
}

/** @param {number} bytes */
export function textoTamano(bytes) {
	const numero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${numero.format(bytes / 1024)} KB`;
	return `${numero.format(bytes / (1024 * 1024))} MB`;
}

/** @param {string} nombre */
export function extensionArchivo(nombre) {
	const limpio = nombre.split(/[/\\]/).pop() ?? '';
	const punto = limpio.lastIndexOf('.');
	if (punto <= 0) return '';
	return limpio.slice(punto + 1).toLowerCase();
}

/**
 * Acepta PDF, JPG y PNG. Si el navegador no manda tipo, basta la extensión.
 * @param {File} archivo
 */
export function mimePermitido(archivo) {
	const esperado = MIME_POR_EXTENSION[extensionArchivo(archivo.name)];
	if (!esperado) return null;
	const declarado = archivo.type.toLowerCase();
	if (!declarado || declarado === 'application/octet-stream') return esperado;
	if (declarado === 'image/jpg' && esperado === 'image/jpeg') return esperado;
	if (declarado !== esperado) return null;
	return esperado;
}

/** @param {string} nombre */
export function nombreLimpio(nombre) {
	const base = nombre.split(/[/\\]/).pop() ?? 'archivo';
	const punto = base.lastIndexOf('.');
	const extension = punto > 0 ? base.slice(punto + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
	const tronco = (punto > 0 ? base.slice(0, punto) : base)
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 60);
	return `${tronco || 'archivo'}${extension ? `.${extension}` : ''}`;
}

/** @param {string} clienteId @param {string} nombreOriginal */
export function rutaArchivo(clienteId, nombreOriginal) {
	const ahora = new Date();
	const fecha = [
		ahora.getFullYear(),
		String(ahora.getMonth() + 1).padStart(2, '0'),
		String(ahora.getDate()).padStart(2, '0')
	].join('');
	const hora = [
		String(ahora.getHours()).padStart(2, '0'),
		String(ahora.getMinutes()).padStart(2, '0'),
		String(ahora.getSeconds()).padStart(2, '0'),
		String(ahora.getMilliseconds()).padStart(3, '0')
	].join('');
	return `clientes/${clienteId}/${fecha}-${hora}-${nombreLimpio(nombreOriginal)}`;
}
