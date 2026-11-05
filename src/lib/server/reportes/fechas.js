/**
 * @param {Date} [base]
 * @returns {{ desde: string, hasta: string }}
 */
export function mesActualISO(base = new Date()) {
	const anio = base.getFullYear();
	const mes = base.getMonth();
	const desde = new Date(Date.UTC(anio, mes, 1));
	const hasta = new Date(Date.UTC(anio, mes + 1, 0));
	return { desde: aISO(desde), hasta: aISO(hasta) };
}

/** @param {Date} fecha */
export function aISO(fecha) {
	const y = fecha.getUTCFullYear();
	const m = String(fecha.getUTCMonth() + 1).padStart(2, '0');
	const d = String(fecha.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

/**
 * @param {string | null | undefined} valor
 * @returns {Date | null}
 */
export function parseFechaISO(valor) {
	if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
	const [anio, mes, dia] = valor.split('-').map(Number);
	const fecha = new Date(Date.UTC(anio, mes - 1, dia));
	if (
		fecha.getUTCFullYear() !== anio ||
		fecha.getUTCMonth() !== mes - 1 ||
		fecha.getUTCDate() !== dia
	) {
		return null;
	}
	return fecha;
}

/** @param {Date} fecha */
export function inicioDiaUTC(fecha) {
	return new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
}

/** @param {Date} fecha */
export function finDiaUTC(fecha) {
	return new Date(
		Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate(), 23, 59, 59, 999)
	);
}

/**
 * Misma regla que Cobranza: días desde la fecha de la cotización hasta hoy.
 * @param {Date} fecha
 */
export function diasTranscurridos(fecha) {
	const hoy = new Date();
	const inicioHoy = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
	const inicio = Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate());
	return Math.max(0, Math.round((inicioHoy - inicio) / 86400000));
}

/** @param {Date | string | null | undefined} valor */
export function fechaCsv(valor) {
	if (!valor) return '';
	const fecha = valor instanceof Date ? valor : new Date(valor);
	if (Number.isNaN(fecha.getTime())) return '';
	return aISO(
		new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()))
	);
}

const fechaLargaFmt = new Intl.DateTimeFormat('es-MX', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC'
});

/** @param {Date | string | null | undefined} valor */
export function fechaLargaEs(valor) {
	if (!valor) return '—';
	const fecha = valor instanceof Date ? valor : new Date(valor);
	if (Number.isNaN(fecha.getTime())) return '—';
	return fechaLargaFmt.format(fecha);
}

/** @param {Date} [ahora] */
export function stampArchivo(ahora = new Date()) {
	const y = ahora.getFullYear();
	const m = String(ahora.getMonth() + 1).padStart(2, '0');
	const d = String(ahora.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}
