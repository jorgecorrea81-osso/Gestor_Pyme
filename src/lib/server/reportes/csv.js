import { fechaCsv } from '#lib/server/reportes/fechas.js';

/**
 * @param {string | number | Date | null | undefined} valor
 * @returns {string}
 */
function escapar(valor) {
	const texto = valor == null ? '' : String(valor);
	if (/[",\n\r]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
	return texto;
}

/**
 * @param {{
 *   titulo: string,
 *   columnas: { key: string, header: string, tipo: string }[],
 *   filas: Record<string, unknown>[],
 *   resumen?: { etiqueta: string, cantidad: number | null, monto: number, fuerte?: boolean }[],
 *   cliente?: { nombre: string, empresa?: string | null, rfc?: string | null, correo: string, telefono?: string | null }
 * }} reporte
 * @param {string[]} filtrosTexto
 */
export function generarCsv(reporte, filtrosTexto) {
	/** @type {string[]} */
	const lineas = [];
	lineas.push(escapar(reporte.titulo));
	for (const filtro of filtrosTexto) lineas.push(escapar(filtro));
	if (reporte.cliente) {
		lineas.push(escapar(`Cliente: ${reporte.cliente.nombre}`));
		if (reporte.cliente.empresa) lineas.push(escapar(`Empresa: ${reporte.cliente.empresa}`));
		if (reporte.cliente.rfc) lineas.push(escapar(`RFC: ${reporte.cliente.rfc}`));
		lineas.push(escapar(`Correo: ${reporte.cliente.correo}`));
	}
	lineas.push('');
	lineas.push(reporte.columnas.map((col) => escapar(col.header)).join(','));

	if (reporte.filas.length === 0) {
		lineas.push(escapar('Sin registros para los filtros seleccionados'));
	} else {
		for (const fila of reporte.filas) {
			lineas.push(
				reporte.columnas
					.map((col) => {
						const valor = fila[col.key];
						if (valor == null || valor === '') return '';
						if (col.tipo === 'fecha') return escapar(fechaCsv(/** @type {Date | string} */ (valor)));
						if (col.tipo === 'moneda') return escapar(Number(valor).toFixed(2));
						return escapar(/** @type {string | number} */ (valor));
					})
					.join(',')
			);
		}
	}

	if (reporte.resumen?.length) {
		lineas.push('');
		lineas.push(['Resumen', 'Cantidad', 'Monto'].map(escapar).join(','));
		for (const item of reporte.resumen) {
			lineas.push(
				[
					escapar(item.etiqueta),
					item.cantidad == null ? '' : escapar(item.cantidad),
					escapar(Number(item.monto).toFixed(2))
				].join(',')
			);
		}
	}

	return Buffer.from(`\uFEFF${lineas.join('\r\n')}`, 'utf8');
}
