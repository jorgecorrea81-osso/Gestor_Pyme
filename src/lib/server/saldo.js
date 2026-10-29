import { redondear } from '#lib/cotizacion';
import { formatearDinero } from '#lib/formato';

/** Estados que generan cuenta por cobrar. Es el mismo criterio que Cobranza. */
export const ESTADOS_CUENTA = ['APROBADA', 'FACTURADA'];

/**
 * @param {{ total?: unknown, pagos?: { monto?: unknown }[] }} cotizacion
 */
export function desgloseSaldo(cotizacion) {
	const total = redondear(cotizacion.total);
	const pagado = redondear(
		(cotizacion.pagos ?? []).reduce((suma, pago) => suma + Number(pago.monto), 0)
	);
	return {
		total,
		pagado,
		saldoPendiente: redondear(total - pagado)
	};
}

/**
 * Suma el saldo positivo de cada cotización APROBADA o FACTURADA.
 * Un saldo en cero no compensa el de otra cotización.
 * @param {{ estado?: string, total?: unknown, pagos?: { monto?: unknown }[] }[]} cotizaciones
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
