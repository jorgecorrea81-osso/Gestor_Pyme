import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { etiquetaEstado } from '#lib/formato';
import { despacho } from '#lib/server/despacho';

const CM = (2 / 2.54) * 72;
const ANCHO = 612;
const ALTO = 792;
const TEAL = '#1D5C6B';
const TURQUESA = '#2BB3C0';
const TURQUESA_SUAVE = '#E5F6F8';
const TINTA = '#1F2A37';
const LINEA = '#D5E4E7';
const MUTED = '#5B6B78';
const LIMITE = ALTO - CM - 36;

const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const cantidadFmt = new Intl.NumberFormat('es-MX', {
	minimumFractionDigits: 0,
	maximumFractionDigits: 2
});
const fechaLargaFmt = new Intl.DateTimeFormat('es-MX', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC'
});

const columnas = {
	descripcion: { x: CM + 6, ancho: 214 },
	cantidad: { x: CM + 226, ancho: 52 },
	precio: { x: CM + 284, ancho: 100 },
	importe: { x: CM + 390, ancho: ANCHO - CM - (CM + 390) - 6 }
};

/** @param {number | string | { toString(): string }} valor */
function monto(valor) {
	return `${dinero.format(Number(valor))} MXN`;
}

/** @param {Date | string | null | undefined} valor */
function fechaLarga(valor) {
	if (!valor) return '—';
	const fecha = valor instanceof Date ? valor : new Date(valor);
	if (Number.isNaN(fecha.getTime())) return '—';
	return fechaLargaFmt.format(fecha);
}

function leerLogo() {
	const rutas = [
		join(process.cwd(), 'static', 'oso-blanco.png'),
		join(process.cwd(), 'build', 'client', 'oso-blanco.png')
	];
	for (const ruta of rutas) {
		try {
			return readFileSync(ruta);
		} catch {
			// El logo es opcional si el archivo no está en esa ruta.
		}
	}
	return null;
}

/**
 * @param {import('pdfkit').PDFDocument} doc
 * @param {string} textoValor
 * @param {number} x
 * @param {number} y
 * @param {object} opciones
 */
function texto(doc, textoValor, x, y, opciones) {
	doc.text(textoValor, x, y, { lineBreak: false, ...opciones });
}

/** @param {PDFKit.PDFDocument} doc */
function membrete(doc) {
	doc.save();
	doc.rect(0, 0, ANCHO, 68).fill(TEAL);
	doc.restore();

	const logo = leerLogo();
	if (logo) {
		try {
			doc.image(logo, CM, 16, { fit: [36, 36] });
		} catch (error) {
			console.error('[pdf] No se pudo dibujar el logo:', error);
		}
	}

	doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(16);
	texto(doc, despacho.nombre, CM, 26, {
		width: ANCHO - CM * 2,
		align: 'right'
	});

	let y = 84;
	doc.fillColor(MUTED).font('Helvetica').fontSize(9);
	const lineas = [despacho.rfc, despacho.direccion, despacho.telefono, despacho.correo].filter(Boolean);
	for (const linea of lineas) {
		doc.text(linea, CM, y, { width: ANCHO - CM * 2 });
		y = doc.y + 2;
	}
	return y + 12;
}

/**
 * @param {PDFKit.PDFDocument} doc
 * @param {{ numero: string, fecha: Date | string, vencimiento: Date | string | null, estado: string }} cotizacion
 * @param {number} y
 */
function datosCotizacion(doc, cotizacion, y) {
	doc.fillColor(TURQUESA).font('Helvetica-Bold').fontSize(18);
	doc.text(cotizacion.numero, CM, y, { width: ANCHO - CM * 2 });
	y = doc.y + 8;
	doc.fillColor(TINTA).font('Helvetica').fontSize(10);
	const lineas = [
		`Fecha: ${fechaLarga(cotizacion.fecha)}`,
		`Vencimiento: ${fechaLarga(cotizacion.vencimiento)}`,
		`Estado: ${etiquetaEstado(cotizacion.estado)}`
	];
	for (const linea of lineas) {
		doc.text(linea, CM, y, { width: ANCHO - CM * 2 });
		y = doc.y + 2;
	}
	return y + 12;
}

/**
 * @param {PDFKit.PDFDocument} doc
 * @param {{ nombre: string, empresa?: string | null, rfc?: string | null, correo: string, telefono?: string | null }} cliente
 * @param {number} y
 */
function datosCliente(doc, cliente, y) {
	doc.fillColor(TEAL).font('Helvetica-Bold').fontSize(11);
	doc.text('Cliente', CM, y, { width: ANCHO - CM * 2 });
	y = doc.y + 4;
	doc.fillColor(TINTA).font('Helvetica').fontSize(10);
	const razon = cliente.empresa || cliente.nombre;
	const lineas = [
		razon,
		cliente.empresa && cliente.nombre && cliente.empresa !== cliente.nombre ? cliente.nombre : '',
		cliente.rfc ? `RFC: ${cliente.rfc}` : '',
		cliente.correo ? `Correo: ${cliente.correo}` : '',
		cliente.telefono ? `Teléfono: ${cliente.telefono}` : ''
	].filter(Boolean);
	for (const linea of lineas) {
		doc.text(linea, CM, y, { width: ANCHO - CM * 2 });
		y = doc.y + 2;
	}
	return y + 14;
}

/** @param {PDFKit.PDFDocument} doc @param {number} y */
function encabezadoTabla(doc, y) {
	const alto = 22;
	doc.save();
	doc.rect(CM, y, ANCHO - CM * 2, alto).fill(TURQUESA_SUAVE);
	doc.restore();
	doc.fillColor(TEAL).font('Helvetica-Bold').fontSize(9);
	const textoY = y + 6;
	texto(doc, 'Descripción', columnas.descripcion.x, textoY, { width: columnas.descripcion.ancho });
	texto(doc, 'Cantidad', columnas.cantidad.x, textoY, { width: columnas.cantidad.ancho, align: 'right' });
	texto(doc, 'Precio unitario', columnas.precio.x, textoY, { width: columnas.precio.ancho, align: 'right' });
	texto(doc, 'Importe', columnas.importe.x, textoY, { width: columnas.importe.ancho, align: 'right' });
	return y + alto;
}

/**
 * @param {PDFKit.PDFDocument} doc
 * @param {{ descripcion: string, cantidad: number | string, precioUnitario: number | string, subtotal: number | string }[]} conceptos
 * @param {number} y
 */
function tabla(doc, conceptos, y) {
	y = encabezadoTabla(doc, y);
	if (conceptos.length === 0) {
		doc.fillColor(MUTED).font('Helvetica').fontSize(9);
		doc.text('Sin conceptos.', columnas.descripcion.x, y + 6, { width: columnas.descripcion.ancho });
		return doc.y + 10;
	}

	for (const concepto of conceptos) {
		doc.font('Helvetica').fontSize(9);
		const descripcion = String(concepto.descripcion ?? '');
		const altoTexto = doc.heightOfString(descripcion, { width: columnas.descripcion.ancho });
		const alto = Math.max(22, altoTexto + 10);
		if (y + alto > LIMITE) {
			doc.addPage();
			y = CM;
			y = encabezadoTabla(doc, y);
		}
		const textoY = y + 5;
		doc.fillColor(TINTA).font('Helvetica').fontSize(9);
		doc.text(descripcion, columnas.descripcion.x, textoY, { width: columnas.descripcion.ancho });
		texto(doc, cantidadFmt.format(Number(concepto.cantidad)), columnas.cantidad.x, textoY, {
			width: columnas.cantidad.ancho,
			align: 'right'
		});
		texto(doc, monto(concepto.precioUnitario), columnas.precio.x, textoY, {
			width: columnas.precio.ancho,
			align: 'right'
		});
		texto(doc, monto(concepto.subtotal), columnas.importe.x, textoY, {
			width: columnas.importe.ancho,
			align: 'right'
		});
		const base = y + alto;
		doc
			.moveTo(CM, base)
			.lineTo(ANCHO - CM, base)
			.strokeColor(LINEA)
			.lineWidth(0.4)
			.stroke();
		y = base;
	}
	return y + 14;
}

/**
 * @param {PDFKit.PDFDocument} doc
 * @param {{ subtotal: number | string, iva: number | string, total: number | string }} cotizacion
 * @param {number} y
 */
function totales(doc, cotizacion, y) {
	const filas = [
		{ etiqueta: 'Subtotal', valor: cotizacion.subtotal, fuerte: false },
		{ etiqueta: 'IVA', valor: cotizacion.iva, fuerte: false },
		{ etiqueta: 'Total', valor: cotizacion.total, fuerte: true }
	];
	if (y + filas.length * 18 > LIMITE) {
		doc.addPage();
		y = CM;
	}
	const x = ANCHO - CM - 220;
	for (const fila of filas) {
		doc
			.fillColor(TINTA)
			.font(fila.fuerte ? 'Helvetica-Bold' : 'Helvetica')
			.fontSize(fila.fuerte ? 12 : 10);
		texto(doc, fila.etiqueta, x, y, { width: 80 });
		texto(doc, monto(fila.valor), x + 80, y, { width: 140, align: 'right' });
		y += fila.fuerte ? 20 : 16;
	}
}

/**
 * @param {PDFKit.PDFDocument} doc
 * @param {{ vencimiento: Date | string | null }} cotizacion
 */
function numerar(doc, cotizacion) {
	const rango = doc.bufferedPageRange();
	const validez = cotizacion.vencimiento
		? `Esta cotización es válida hasta ${fechaLarga(cotizacion.vencimiento)}`
		: 'Esta cotización no indica fecha de vencimiento';
	for (let indice = 0; indice < rango.count; indice += 1) {
		doc.switchToPage(rango.start + indice);
		const margenInferior = doc.page.margins.bottom;
		doc.page.margins.bottom = 0;
		const y = ALTO - CM + 16;
		doc.fillColor(MUTED).font('Helvetica').fontSize(8);
		texto(doc, validez, CM, y, { width: 340 });
		texto(doc, `Página ${indice + 1} de ${rango.count}`, CM, y, {
			width: ANCHO - CM * 2,
			align: 'right'
		});
		doc.page.margins.bottom = margenInferior;
	}
}

/**
 * @param {{
 *   numero: string,
 *   estado: string,
 *   fecha: Date | string,
 *   vencimiento: Date | string | null,
 *   subtotal: number | string,
 *   iva: number | string,
 *   total: number | string,
 *   cliente: { nombre: string, empresa?: string | null, rfc?: string | null, correo: string, telefono?: string | null },
 *   conceptos: { descripcion: string, cantidad: number | string, precioUnitario: number | string, subtotal: number | string }[]
 * }} cotizacion
 * @returns {Promise<Buffer>}
 */
export function generarPdfCotizacion(cotizacion) {
	return new Promise((resolve, reject) => {
		const doc = new PDFDocument({
			size: 'LETTER',
			margins: { top: CM, bottom: CM, left: CM, right: CM },
			bufferPages: true,
			info: { Title: cotizacion.numero, Author: despacho.nombre }
		});
		/** @type {Buffer[]} */
		const partes = [];
		doc.on('data', (parte) => partes.push(parte));
		doc.on('end', () => resolve(Buffer.concat(partes)));
		doc.on('error', reject);

		let y = membrete(doc);
		y = datosCotizacion(doc, cotizacion, y);
		y = datosCliente(doc, cotizacion.cliente, y);
		y = tabla(doc, cotizacion.conceptos, y);
		totales(doc, cotizacion, y);
		numerar(doc, cotizacion);
		doc.end();
	});
}

/**
 * @param {Parameters<typeof generarPdfCotizacion>[0]} cotizacion
 * @returns {Promise<{ archivo: { filename: string, content: Buffer } | null, aviso: string }>}
 */
export async function archivoPdfCorreo(cotizacion) {
	try {
		const content = await generarPdfCotizacion(cotizacion);
		return { archivo: { filename: `${cotizacion.numero}.pdf`, content }, aviso: '' };
	} catch (error) {
		console.error('[pdf] No se pudo generar la cotización:', error);
		const aviso = error instanceof Error ? error.message : 'No se pudo generar el PDF';
		return { archivo: null, aviso };
	}
}
