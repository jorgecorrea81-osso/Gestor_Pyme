/** @typedef {'0-30' | '31-60' | '61-90' | '90+'} RangoAntiguedad */

/** @type {{ clave: RangoAntiguedad, etiqueta: string, claseFila: string, claseBadge: string }[]} */
export const RANGOS_ANTIGUEDAD = [
	{ clave: '0-30', etiqueta: '0–30 días', claseFila: 'row-antiguedad-0-30', claseBadge: 'badge-antiguedad-0-30' },
	{ clave: '31-60', etiqueta: '31–60 días', claseFila: 'row-antiguedad-31-60', claseBadge: 'badge-antiguedad-31-60' },
	{ clave: '61-90', etiqueta: '61–90 días', claseFila: 'row-antiguedad-61-90', claseBadge: 'badge-antiguedad-61-90' },
	{ clave: '90+', etiqueta: 'Más de 90 días', claseFila: 'row-antiguedad-90', claseBadge: 'badge-antiguedad-90' }
];

/** @param {number} dias @returns {RangoAntiguedad} */
export function rangoAntiguedad(dias) {
	const valor = Math.max(0, Number(dias) || 0);
	if (valor <= 30) return '0-30';
	if (valor <= 60) return '31-60';
	if (valor <= 90) return '61-90';
	return '90+';
}

/** @param {RangoAntiguedad | string} clave */
export function etiquetaAntiguedad(clave) {
	return RANGOS_ANTIGUEDAD.find((rango) => rango.clave === clave)?.etiqueta ?? String(clave);
}

/** @param {RangoAntiguedad | string} clave */
export function claseFilaAntiguedad(clave) {
	return RANGOS_ANTIGUEDAD.find((rango) => rango.clave === clave)?.claseFila ?? '';
}

/** @param {RangoAntiguedad | string} clave */
export function claseBadgeAntiguedad(clave) {
	return RANGOS_ANTIGUEDAD.find((rango) => rango.clave === clave)?.claseBadge ?? '';
}
