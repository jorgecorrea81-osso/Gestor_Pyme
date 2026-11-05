import { error } from '@sveltejs/kit';
import { mesActualISO, parseFechaISO, finDiaUTC, inicioDiaUTC } from '#lib/server/reportes/fechas.js';

/** @typedef {'xlsx' | 'csv' | 'pdf'} FormatoReporte */

export const FORMATOS = /** @type {const} */ (['xlsx', 'csv', 'pdf']);

export const ESTADOS_COT = /** @type {const} */ ([
	'BORRADOR',
	'ENVIADA',
	'APROBADA',
	'RECHAZADA',
	'FACTURADA'
]);

/**
 * @param {URLSearchParams} searchParams
 * @param {{ exigirCliente?: boolean, exigirFechas?: boolean }} [opciones]
 */
export function parseFiltrosReporte(searchParams, opciones = {}) {
	const formatoRaw = String(searchParams.get('formato') ?? 'xlsx').toLowerCase();
	if (!FORMATOS.includes(/** @type {FormatoReporte} */ (formatoRaw))) {
		error(400, 'Formato no válido. Usa xlsx, csv o pdf.');
	}
	const formato = /** @type {FormatoReporte} */ (formatoRaw);

	const mes = mesActualISO();
	const desdeRaw = String(searchParams.get('desde') ?? mes.desde).trim() || mes.desde;
	const hastaRaw = String(searchParams.get('hasta') ?? mes.hasta).trim() || mes.hasta;
	const desdeFecha = parseFechaISO(desdeRaw);
	const hastaFecha = parseFechaISO(hastaRaw);

	if (!desdeFecha || !hastaFecha) {
		error(400, 'Las fechas deben tener el formato AAAA-MM-DD.');
	}
	if (desdeFecha.getTime() > hastaFecha.getTime()) {
		error(400, 'La fecha inicial no puede ser posterior a la final.');
	}

	const clienteId = String(searchParams.get('clienteId') ?? '').trim();
	if (opciones.exigirCliente && !clienteId) {
		error(400, 'Elige un cliente para este reporte.');
	}

	const estadoRaw = String(searchParams.get('estado') ?? '').trim().toUpperCase();
	const estado =
		!estadoRaw || estadoRaw === 'TODOS'
			? ''
			: ESTADOS_COT.includes(/** @type {(typeof ESTADOS_COT)[number]} */ (estadoRaw))
				? estadoRaw
				: (() => {
						error(400, 'Estado de cotización no válido.');
					})();

	if (opciones.exigirFechas === false) {
		/* fechas siguen siendo válidas; algunos reportes las ignoran */
	}

	return {
		formato,
		desde: desdeRaw,
		hasta: hastaRaw,
		desdeDate: inicioDiaUTC(desdeFecha),
		hastaDate: finDiaUTC(hastaFecha),
		clienteId,
		estado
	};
}

/**
 * @param {{ desde: string, hasta: string, clienteId?: string, estado?: string, clienteNombre?: string }} filtros
 * @returns {string[]}
 */
export function textoFiltrosAplicados(filtros) {
	const lineas = [`Periodo: ${filtros.desde} a ${filtros.hasta}`];
	if (filtros.clienteNombre) lineas.push(`Cliente: ${filtros.clienteNombre}`);
	else if (filtros.clienteId) lineas.push(`Cliente: ${filtros.clienteId}`);
	if (filtros.estado) lineas.push(`Estado: ${filtros.estado}`);
	return lineas;
}
