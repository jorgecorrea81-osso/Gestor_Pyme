import { redondear } from '#lib/cotizacion';
import { formatearDinero } from '#lib/formato';

/** Solo una factura genera cuenta por cobrar. */
export const ESTADOS_CUENTA = ['FACTURADA'];

/**
 * Saldo de una factura: total menos lo aplicado directamente a esa factura.
 * El crédito suelto del cliente no baja este saldo hasta crear AplicacionPago.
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
 * Dinero del cliente que aún no se aplicó a una factura.
 * @param {{ monto?: unknown, aplicaciones?: { monto?: unknown }[] }[]} pagos
 */
export function creditoSinAplicar(pagos) {
	return redondear(
		pagos.reduce((suma, pago) => {
			const aplicado = redondear(
				(pago.aplicaciones ?? []).reduce((parcial, aplicacion) => parcial + Number(aplicacion.monto), 0)
			);
			return suma + Math.max(0, redondear(Number(pago.monto) - aplicado));
		}, 0)
	);
}

/**
 * Reparte un monto de crédito sobre pagos con saldo disponible (más antiguos primero).
 * @param {{ id: string, fecha?: Date | string | null, monto?: unknown, aplicaciones?: { monto?: unknown }[] }[]} pagos
 * @param {number} montoAAplicar
 * @returns {{ pagoId: string, monto: number }[]}
 */
export function repartirCreditoEnPagos(pagos, montoAAplicar) {
	const orden = [...pagos].sort((a, b) => {
		const fechaA = new Date(a.fecha ?? 0).getTime();
		const fechaB = new Date(b.fecha ?? 0).getTime();
		return fechaA - fechaB || a.id.localeCompare(b.id);
	});
	let restante = redondear(Math.max(0, montoAAplicar));
	/** @type {{ pagoId: string, monto: number }[]} */
	const partes = [];
	for (const pago of orden) {
		if (restante <= 0) break;
		const aplicado = redondear(
			(pago.aplicaciones ?? []).reduce((suma, aplicacion) => suma + Number(aplicacion.monto), 0)
		);
		const disponible = redondear(Math.max(0, redondear(Number(pago.monto)) - aplicado));
		const usar = redondear(Math.min(restante, disponible));
		if (usar <= 0) continue;
		partes.push({ pagoId: pago.id, monto: usar });
		restante = redondear(restante - usar);
	}
	return partes;
}

/**
 * Cartera por factura: solo AplicacionPago. El crédito suelto no se netea aquí.
 * @param {{ id: string, estado?: string, total?: unknown, aplicaciones?: { monto?: unknown }[] }[]} facturas
 */
export function saldosCartera(facturas) {
	/** @type {Map<string, { saldoPendiente: number, pagado: number }>} */
	const resultado = new Map();
	for (const factura of facturas) {
		if (factura.estado && !ESTADOS_CUENTA.includes(factura.estado)) continue;
		const desglose = desgloseSaldo(factura);
		resultado.set(factura.id, {
			saldoPendiente: desglose.saldoPendiente,
			pagado: desglose.pagado
		});
	}
	return resultado;
}

/**
 * Saldo pendiente del cliente: facturas FACTURADA menos aplicaciones.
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

/** @param {number} credito */
export function avisoSaldoAFavor(credito) {
	return `Tiene un saldo a favor de ${textoSaldoMxn(credito)}. No reduce la cartera hasta que se aplique a una factura.`;
}

/** @param {number} saldo */
export function errorDesactivarConSaldo(saldo) {
	return `No se puede desactivar: el cliente tiene un saldo pendiente de ${textoSaldoMxn(saldo)}.`;
}
