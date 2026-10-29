import { redondear } from '#lib/cotizacion';
import { formatearDinero } from '#lib/formato';

/** Solo una factura genera cuenta por cobrar. */
export const ESTADOS_CUENTA = ['FACTURADA'];

/**
 * Saldo de una factura: total menos lo aplicado directamente a esa factura.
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
 * Reparte el crédito del cliente en sus facturas abiertas, de la más antigua a la más reciente.
 * @param {{ id: string, fecha?: Date | string | null, saldoPendiente: number }[]} facturas
 * @param {number} credito
 */
export function aplicarCreditoAFacturas(facturas, credito) {
	const orden = [...facturas].sort((a, b) => {
		const fechaA = new Date(a.fecha ?? 0).getTime();
		const fechaB = new Date(b.fecha ?? 0).getTime();
		return fechaA - fechaB || a.id.localeCompare(b.id);
	});
	let restante = redondear(Math.max(0, credito));
	/** @type {Map<string, number>} */
	const saldos = new Map();
	for (const factura of orden) {
		const usar = redondear(Math.min(restante, Math.max(0, factura.saldoPendiente)));
		restante = redondear(restante - usar);
		saldos.set(factura.id, redondear(Math.max(0, factura.saldoPendiente - usar)));
	}
	return saldos;
}

/**
 * Cartera por factura: total facturado menos lo aplicado a esa factura y el crédito suelto del mismo cliente.
 * @param {{ id: string, clienteId: string, estado?: string, fecha?: Date | string | null, total?: unknown, aplicaciones?: { monto?: unknown }[] }[]} facturas
 * @param {{ clienteId: string, monto?: unknown, aplicaciones?: { monto?: unknown }[] }[]} pagos
 */
export function saldosCartera(facturas, pagos) {
	/** @type {Map<string, { id: string, fecha?: Date | string | null, saldoPendiente: number, total: number }[]>} */
	const porCliente = new Map();
	for (const factura of facturas) {
		if (factura.estado && !ESTADOS_CUENTA.includes(factura.estado)) continue;
		const desglose = desgloseSaldo(factura);
		const lista = porCliente.get(factura.clienteId) ?? [];
		lista.push({
			id: factura.id,
			fecha: factura.fecha,
			saldoPendiente: desglose.saldoPendiente,
			total: desglose.total
		});
		porCliente.set(factura.clienteId, lista);
	}

	/** @type {Map<string, { monto?: unknown, aplicaciones?: { monto?: unknown }[] }[]>} */
	const pagosPorCliente = new Map();
	for (const pago of pagos) {
		const lista = pagosPorCliente.get(pago.clienteId) ?? [];
		lista.push(pago);
		pagosPorCliente.set(pago.clienteId, lista);
	}

	/** @type {Map<string, { saldoPendiente: number, pagado: number }>} */
	const resultado = new Map();
	for (const [clienteId, lista] of porCliente) {
		const ajustados = aplicarCreditoAFacturas(lista, creditoSinAplicar(pagosPorCliente.get(clienteId) ?? []));
		for (const factura of lista) {
			const saldoPendiente = ajustados.get(factura.id) ?? factura.saldoPendiente;
			resultado.set(factura.id, {
				saldoPendiente,
				pagado: redondear(factura.total - saldoPendiente)
			});
		}
	}
	return resultado;
}

/**
 * Saldo pendiente del cliente: facturas menos pagos aplicados a cada una y al cliente.
 * @param {{ id: string, clienteId?: string, estado?: string, fecha?: Date | string | null, total?: unknown, aplicaciones?: { monto?: unknown }[] }[]} cotizaciones
 * @param {{ clienteId?: string, monto?: unknown, aplicaciones?: { monto?: unknown }[] }[]} [pagos]
 */
export function saldoPendienteCliente(cotizaciones, pagos = []) {
	const clienteId = cotizaciones.find((cotizacion) => cotizacion.clienteId)?.clienteId ?? pagos[0]?.clienteId ?? '';
	const facturas = cotizaciones.map((cotizacion) => ({ ...cotizacion, clienteId: cotizacion.clienteId ?? clienteId }));
	const conCliente = pagos.map((pago) => ({ ...pago, clienteId: pago.clienteId ?? clienteId }));
	return redondear(
		[...saldosCartera(facturas, conCliente).values()].reduce((suma, item) => suma + item.saldoPendiente, 0)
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
