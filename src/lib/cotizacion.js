export const IVA = 0.16;

/** @type {Record<string, string[]>} */
export const TRANSICIONES = {
	BORRADOR: ['ENVIADA', 'RECHAZADA'],
	ENVIADA: ['APROBADA', 'RECHAZADA'],
	APROBADA: ['FACTURADA', 'RECHAZADA'],
	FACTURADA: ['PAGADA'],
	RECHAZADA: ['BORRADOR'],
	PAGADA: []
};

/** @type {Record<string, string>} */
export const ETIQUETAS_TRANSICION = {
	BORRADOR: 'Volver a borrador',
	ENVIADA: 'Enviar al cliente',
	APROBADA: 'Marcar como aprobada',
	RECHAZADA: 'Rechazar',
	FACTURADA: 'Marcar como facturada',
	PAGADA: 'Marcar como pagada'
};

export const METODOS_PAGO = [
	{ value: 'TRANSFERENCIA', label: 'Transferencia' },
	{ value: 'EFECTIVO', label: 'Efectivo' },
	{ value: 'CHEQUE', label: 'Cheque' },
	{ value: 'TARJETA', label: 'Tarjeta' }
];

/** @param {unknown} valor */
export function redondear(valor) {
	const numero = Number(valor);
	if (!Number.isFinite(numero)) return 0;
	return Math.round((numero + Number.EPSILON) * 100) / 100;
}

/** @param {{ cantidad?: unknown, precio?: unknown }} concepto */
export function subtotalConcepto(concepto) {
	return redondear((Number(concepto.cantidad) || 0) * (Number(concepto.precio) || 0));
}

/** @param {{ cantidad?: unknown, precio?: unknown }[]} conceptos */
export function calcularTotales(conceptos) {
	const subtotal = redondear(conceptos.reduce((suma, concepto) => suma + subtotalConcepto(concepto), 0));
	const iva = redondear(subtotal * IVA);
	return { subtotal, iva, total: redondear(subtotal + iva) };
}

/** @param {string} metodo */
export function etiquetaMetodo(metodo) {
	return METODOS_PAGO.find((item) => item.value === metodo)?.label ?? metodo;
}
