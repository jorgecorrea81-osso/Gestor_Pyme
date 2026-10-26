const fecha = new Intl.DateTimeFormat('es-MX', {
	day: '2-digit',
	month: 'short',
	year: 'numeric'
});

const dinero = new Intl.NumberFormat('es-MX', {
	style: 'currency',
	currency: 'MXN'
});

/** @param {string | Date | null | undefined} valor */
export function formatearFecha(valor) {
	if (!valor) return '—';
	const date = valor instanceof Date ? valor : new Date(valor);
	if (Number.isNaN(date.getTime())) return '—';
	return fecha.format(date);
}

/** @param {number} valor */
export function formatearDinero(valor) {
	return dinero.format(valor);
}

/** @param {string} estado */
export function etiquetaEstado(estado) {
	const etiquetas = {
		BORRADOR: 'Borrador',
		ENVIADA: 'Enviada',
		APROBADA: 'Aprobada',
		RECHAZADA: 'Rechazada',
		FACTURADA: 'Facturada',
		PAGADA: 'Pagada'
	};
	return etiquetas[estado] ?? estado;
}
