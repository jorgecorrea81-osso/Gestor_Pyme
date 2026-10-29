import { redondear } from '#lib/cotizacion';
import { formatearDinero } from '#lib/formato';

/** Solo una factura genera cuenta por cobrar. */
export const ESTADOS_CUENTA = ['FACTURADA'];

/**
 * Saldo de una factura: total menos lo aplicado.
 * Un pago sin aplicación no reduce la cartera.
 * @param {{ total?: unknown, aplicaciones?: { monto?: unknown }[] }} cotizacion
 */
export function desgloseSaldo(cotizacion) {
	const total = redondear(cotizacion.total);
	const pagado = redondear(
		(cotizacion.aplicaciones ?? []).reduce((suma, aplicacion) => suma + Number(aplicacion.monto), 0)
	);
	return {
		total,
		pagado,
		saldoPendiente: redondear(Math.max(0, total - pagado))
	};
}

/**
 * Suma el saldo positivo de cada factura.
 * Una factura saldada no compensa el saldo de otra.
 * @param {{ estado?: string, total?: unknown, aplicaciones?: { monto?: unknown }[] }[]} cotizaciones
 */
export function saldoPendienteCliente(cotizaciones) {
	return redondear(
		cotizaciones.reduce((suma, cotizacion) => {
			if (!ESTADOS_CUENTA.includes(cotizacion.estado ?? '')) return suma;
			const { saldoPendiente } = desgloseSaldo(cotizacion);
			return saldoPendiente > 0 ? suma + saldoPendiente : suma;
		}, 0)
	);
}

/** @param {number} saldo */
export function textoSaldoMxn(saldo) {
	return `${formatearDinero(saldo)} MXN`;
}

/** @param {number} saldo */
export function avisoSaldoPendiente(saldo) {
	return `Tiene saldo pendiente de ${textoSaldoMxn(saldo)}`;
}

/** @param {number} saldo */
export function errorDesactivarConSaldo(saldo) {
	return `No se puede desactivar: el cliente tiene un saldo pendiente de ${textoSaldoMxn(saldo)}.`;
}
