import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import { despacho } from '#lib/server/despacho';
import { fechaLargaEs } from '#lib/server/reportes/fechas.js';

const CM = (2 / 2.54) * 72;
const TEAL = '#1D5C6B';
const TURQUESA_SUAVE = '#E5F6F8';
const TINTA = '#1F2A37';
const MUTED = '#5B6B78';
const LINEA = '#D5E4E7';

const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function leerLogo() {
	const rutas = [
		join(process.cwd(), 'static', 'oso-blanco.png'),
		join(process.cwd(), 'build', 'client', 'oso-blanco.png')
	];
	for (const ruta of rutas) {
		try {
			return readFileSync(ruta);
		} catch {
			/* logo opcional */
		}
	}
	return null;
}

/**
 * @param {number | null | undefined} valor
 */
function monto(valor) {
	if (valor == null || Number.isNaN(Number(valor))) return '—';
	return `${dinero.format(Number(valor))} MXN`;
}

/**
 * @param {{
 *   titulo: string,
 *   columnas: { key: string, header: string, tipo: string }[],
 *   filas: Record<string, unknown>[],
 *   resumen?: { etiqueta: string, cantidad: number | null, monto: number, fuerte?: boolean }[],
 *   landscape?: boolean,
 *   cliente?: { nombre: string, empresa?: string | null, rfc?: string | null, correo: string, telefono?: string | null },
 *   saldoInicial?: number
 * }} reporte
 * @param {string[]} filtrosTexto
 * @returns {Promise<Buffer>}
 */
export function generarPdf(reporte, filtrosTexto) {
	return new Promise((resolve, reject) => {
		const landscape = Boolean(reporte.landscape);
		const ancho = landscape ? 792 : 612;
		const alto = landscape ? 612 : 792;
		const doc = new PDFDocument({
			size: 'LETTER',
			layout: landscape ? 'landscape' : 'portrait',
			margins: { top: CM, bottom: CM + 18, left: CM, right: CM },
			bufferPages: true,
			info: { Title: reporte.titulo, Author: despacho.nombre }
		});
		/** @type {Buffer[]} */
		const partes = [];
		doc.on('data', (parte) => partes.push(parte));
		doc.on('end', () => resolve(Buffer.concat(partes)));
		doc.on('error', reject);

		const usable = ancho - CM * 2;
		const cols = reporte.columnas;
		const pesos = cols.map((col) => {
			if (col.tipo === 'moneda') return 1.1;
			if (col.tipo === 'fecha') return 1;
			if (col.tipo === 'numero') return 0.7;
			if (col.key === 'concepto' || col.key === 'cliente' || col.key === 'correo') return 1.6;
			return 1;
		});
		const sumaPesos = pesos.reduce((a, b) => a + b, 0);
		const anchos = pesos.map((peso) => (usable * peso) / sumaPesos);
		/** @type {number[]} */
		const xs = [];
		let xAcc = CM;
		for (const w of anchos) {
			xs.push(xAcc);
			xAcc += w;
		}

		const limite = alto - CM - 36;

		doc.save();
		doc.rect(0, 0, ancho, 56).fill(TEAL);
		doc.restore();
		const logo = leerLogo();
		if (logo) {
			try {
				doc.image(logo, CM, 12, { fit: [28, 28] });
			} catch {
				/* ignore */
			}
		}
		doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(13);
		doc.text(despacho.nombre, CM, 18, { width: usable, align: 'right', lineBreak: false });

		let y = 68;
		doc.fillColor(TEAL).font('Helvetica-Bold').fontSize(14);
		doc.text(reporte.titulo, CM, y, { width: usable });
		y = doc.y + 6;
		doc.fillColor(MUTED).font('Helvetica').fontSize(9);
		for (const filtro of filtrosTexto) {
			doc.text(filtro, CM, y, { width: usable });
			y = doc.y + 1;
		}
		doc.text(`Generado: ${fechaLargaEs(new Date())}`, CM, y, { width: usable });
		y = doc.y + 8;

		if (reporte.cliente) {
			doc.fillColor(TEAL).font('Helvetica-Bold').fontSize(10);
			doc.text('Cliente', CM, y, { width: usable });
			y = doc.y + 2;
			doc.fillColor(TINTA).font('Helvetica').fontSize(9);
			const datos = [
				reporte.cliente.nombre,
				reporte.cliente.empresa,
				reporte.cliente.rfc ? `RFC: ${reporte.cliente.rfc}` : null,
				reporte.cliente.correo,
				reporte.cliente.telefono,
				reporte.saldoInicial != null ? `Saldo inicial: ${monto(reporte.saldoInicial)}` : null
			].filter(Boolean);
			for (const dato of datos) {
				doc.text(String(dato), CM, y, { width: usable });
				y = doc.y + 1;
			}
			y += 6;
		}

		/** @param {number} inicioY */
		function encabezadoTabla(inicioY) {
			const altoFila = 18;
			doc.save();
			doc.rect(CM, inicioY, usable, altoFila).fill(TURQUESA_SUAVE);
			doc.restore();
			doc.fillColor(TEAL).font('Helvetica-Bold').fontSize(8);
			cols.forEach((col, i) => {
				doc.text(col.header, xs[i], inicioY + 5, {
					width: anchos[i] - 4,
					lineBreak: false,
					align: col.tipo === 'moneda' || col.tipo === 'numero' ? 'right' : 'left'
				});
			});
			return inicioY + altoFila;
		}

		/**
		 * @param {unknown} valor
		 * @param {string} tipo
		 */
		function celdaTexto(valor, tipo) {
			if (valor == null || valor === '') return '—';
			if (tipo === 'fecha') return fechaLargaEs(/** @type {Date | string} */ (valor));
			if (tipo === 'moneda') return monto(/** @type {number} */ (valor));
			return String(valor);
		}

		y = encabezadoTabla(y);

		if (reporte.filas.length === 0) {
			doc.fillColor(MUTED).font('Helvetica').fontSize(9);
			doc.text('Sin registros para los filtros seleccionados', CM, y + 6, { width: usable });
			y = doc.y + 12;
		} else {
			for (const fila of reporte.filas) {
				doc.font('Helvetica').fontSize(8);
				let altoFila = 16;
				cols.forEach((col, i) => {
					const texto = celdaTexto(fila[col.key], col.tipo);
					const h = doc.heightOfString(texto, { width: anchos[i] - 4 });
					altoFila = Math.max(altoFila, h + 8);
				});
				if (y + altoFila > limite) {
					doc.addPage();
					y = CM;
					y = encabezadoTabla(y);
				}
				cols.forEach((col, i) => {
					doc.fillColor(TINTA).font('Helvetica').fontSize(8);
					doc.text(celdaTexto(fila[col.key], col.tipo), xs[i], y + 3, {
						width: anchos[i] - 4,
						align: col.tipo === 'moneda' || col.tipo === 'numero' ? 'right' : 'left'
					});
				});
				y += altoFila;
				doc
					.moveTo(CM, y)
					.lineTo(CM + usable, y)
					.strokeColor(LINEA)
					.lineWidth(0.4)
					.stroke();
			}
		}

		if (reporte.resumen?.length) {
			if (y + reporte.resumen.length * 16 + 20 > limite) {
				doc.addPage();
				y = CM;
			}
			y += 10;
			doc.fillColor(TEAL).font('Helvetica-Bold').fontSize(10);
			doc.text('Resumen', CM, y, { width: usable });
			y = doc.y + 4;
			for (const item of reporte.resumen) {
				doc
					.fillColor(TINTA)
					.font(item.fuerte ? 'Helvetica-Bold' : 'Helvetica')
					.fontSize(9);
				const cantidad = item.cantidad == null ? '' : ` (${item.cantidad})`;
				doc.text(`${item.etiqueta}${cantidad}`, CM, y, { width: usable * 0.65, lineBreak: false });
				doc.text(monto(item.monto), CM, y, { width: usable, align: 'right', lineBreak: false });
				y += 14;
			}
		}

		const rango = doc.bufferedPageRange();
		for (let i = 0; i < rango.count; i += 1) {
			doc.switchToPage(rango.start + i);
			const margen = doc.page.margins.bottom;
			doc.page.margins.bottom = 0;
			doc.fillColor(MUTED).font('Helvetica').fontSize(8);
			doc.text(`Página ${i + 1} de ${rango.count}`, CM, alto - CM + 8, {
				width: usable,
				align: 'right',
				lineBreak: false
			});
			doc.page.margins.bottom = margen;
		}

		doc.end();
	});
}
