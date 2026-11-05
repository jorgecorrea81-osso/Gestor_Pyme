import ExcelJS from 'exceljs';
import { despacho } from '#lib/server/despacho';
import { fechaCsv } from '#lib/server/reportes/fechas.js';

const TURQUESA_SUAVE = 'E5F6F8';
const TEAL = '1D5C6B';

/**
 * @param {{
 *   titulo: string,
 *   columnas: { key: string, header: string, tipo: string }[],
 *   filas: Record<string, unknown>[],
 *   resumen?: { etiqueta: string, cantidad: number | null, monto: number, fuerte?: boolean }[],
 *   cliente?: { nombre: string, empresa?: string | null, rfc?: string | null, correo: string, telefono?: string | null },
 *   saldoInicial?: number
 * }} reporte
 * @param {string[]} filtrosTexto
 */
export async function generarExcel(reporte, filtrosTexto) {
	const libro = new ExcelJS.Workbook();
	libro.creator = despacho.nombre;
	libro.created = new Date();
	const hoja = libro.addWorksheet('Reporte', {
		views: [{ state: 'frozen', ySplit: 0 }]
	});

	let fila = 1;
	hoja.getCell(fila, 1).value = despacho.nombre;
	hoja.getCell(fila, 1).font = { bold: true, size: 14, color: { argb: `FF${TEAL}` } };
	fila += 1;
	hoja.getCell(fila, 1).value = reporte.titulo;
	hoja.getCell(fila, 1).font = { bold: true, size: 12 };
	fila += 1;
	for (const texto of filtrosTexto) {
		hoja.getCell(fila, 1).value = texto;
		fila += 1;
	}
	hoja.getCell(fila, 1).value = `Generado: ${new Date().toLocaleString('es-MX')}`;
	fila += 1;

	if (reporte.cliente) {
		fila += 1;
		hoja.getCell(fila, 1).value = 'Datos del cliente';
		hoja.getCell(fila, 1).font = { bold: true };
		fila += 1;
		const datos = [
			reporte.cliente.nombre,
			reporte.cliente.empresa,
			reporte.cliente.rfc ? `RFC: ${reporte.cliente.rfc}` : null,
			reporte.cliente.correo,
			reporte.cliente.telefono
		].filter(Boolean);
		for (const dato of datos) {
			hoja.getCell(fila, 1).value = dato;
			fila += 1;
		}
		if (reporte.saldoInicial != null) {
			hoja.getCell(fila, 1).value = 'Saldo inicial';
			hoja.getCell(fila, 2).value = reporte.saldoInicial;
			hoja.getCell(fila, 2).numFmt = '"$"#,##0.00';
			fila += 1;
		}
	}

	fila += 1;
	const filaEncabezado = fila;
	reporte.columnas.forEach((col, indice) => {
		const celda = hoja.getCell(filaEncabezado, indice + 1);
		celda.value = col.header;
		celda.font = { bold: true, color: { argb: `FF${TEAL}` } };
		celda.fill = {
			type: 'pattern',
			pattern: 'solid',
			fgColor: { argb: `FF${TURQUESA_SUAVE}` }
		};
	});
	fila += 1;

	if (reporte.filas.length === 0) {
		hoja.getCell(fila, 1).value = 'Sin registros para los filtros seleccionados';
		fila += 1;
	} else {
		for (const registro of reporte.filas) {
			reporte.columnas.forEach((col, indice) => {
				const celda = hoja.getCell(fila, indice + 1);
				const valor = registro[col.key];
				if (valor == null || valor === '') {
					celda.value = null;
					return;
				}
				if (col.tipo === 'fecha') {
					const iso = fechaCsv(/** @type {Date | string} */ (valor));
					if (!iso) {
						celda.value = null;
						return;
					}
					const [y, m, d] = iso.split('-').map(Number);
					celda.value = new Date(Date.UTC(y, m - 1, d));
					celda.numFmt = 'dd/mm/yyyy';
					return;
				}
				if (col.tipo === 'moneda') {
					celda.value = Number(valor);
					celda.numFmt = '"$"#,##0.00';
					return;
				}
				if (col.tipo === 'numero') {
					celda.value = Number(valor);
					return;
				}
				celda.value = String(valor);
			});
			fila += 1;
		}
	}

	if (reporte.resumen?.length) {
		fila += 1;
		hoja.getCell(fila, 1).value = 'Resumen';
		hoja.getCell(fila, 1).font = { bold: true };
		fila += 1;
		for (const item of reporte.resumen) {
			hoja.getCell(fila, 1).value = item.etiqueta;
			hoja.getCell(fila, 2).value = item.cantidad;
			hoja.getCell(fila, 3).value = item.monto;
			hoja.getCell(fila, 3).numFmt = '"$"#,##0.00';
			if (item.fuerte) {
				hoja.getCell(fila, 1).font = { bold: true };
				hoja.getCell(fila, 2).font = { bold: true };
				hoja.getCell(fila, 3).font = { bold: true };
			}
			fila += 1;
		}
	}

	hoja.views = [{ state: 'frozen', ySplit: filaEncabezado }];

	reporte.columnas.forEach((col, indice) => {
		let max = col.header.length;
		for (const registro of reporte.filas.slice(0, 200)) {
			const valor = registro[col.key];
			const largo = valor == null ? 0 : String(valor).length;
			if (largo > max) max = largo;
		}
		hoja.getColumn(indice + 1).width = Math.min(42, Math.max(12, max + 2));
	});

	const buffer = await libro.xlsx.writeBuffer();
	return Buffer.from(buffer);
}
