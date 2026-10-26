const fecha = new Intl.DateTimeFormat('es-MX', {
	day: '2-digit',
	month: 'short',
	year: 'numeric'
});

const fechaHora = new Intl.DateTimeFormat('es-MX', {
	day: '2-digit',
	month: 'short',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit'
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

/** @param {string | Date | null | undefined} valor */
export function formatearFechaHora(valor) {
	if (!valor) return '—';
	const date = valor instanceof Date ? valor : new Date(valor);
	if (Number.isNaN(date.getTime())) return '—';
	return fechaHora.format(date);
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

/** @param {string} estado */
export function claseEstado(estado) {
	const clases = {
		BORRADOR: 'bg-slate-200 text-slate-700',
		ENVIADA: 'bg-amber-100 text-amber-900',
		APROBADA: 'bg-green-100 text-green-800',
		RECHAZADA: 'bg-red-100 text-red-800',
		FACTURADA: 'bg-purple-100 text-purple-800',
		PAGADA: 'bg-teal-100 text-teal-800'
	};
	return clases[estado] ?? 'bg-slate-100 text-slate-700';
}
