import { error } from '@sveltejs/kit';
import { etiquetaMetodo, redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';
import { ESTADOS_CUENTA, creditoSinAplicar, desgloseSaldo } from '#lib/server/saldo';

/**
 * Estado de cuenta por cliente: saldo inicial, movimientos y saldo a favor.
 * Cargos = facturas; abonos = aplicaciones (pago inmediato o saldo a favor).
 * @param {{ desdeDate: Date, hastaDate: Date, clienteId: string }} filtros
 */
export async function reporteEstadoCuenta(filtros) {
	if (!filtros.clienteId) error(400, 'Elige un cliente para este reporte.');

	const cliente = await prisma.cliente.findUnique({
		where: { id: filtros.clienteId },
		select: {
			id: true,
			nombre: true,
			empresa: true,
			rfc: true,
			correo: true,
			telefono: true,
			direccion: true
		}
	});
	if (!cliente) error(404, 'Cliente no encontrado');

	const [facturas, pagos, aplicaciones] = await Promise.all([
		prisma.cotizacion.findMany({
			where: { clienteId: cliente.id, estado: { in: ESTADOS_CUENTA } },
			select: {
				id: true,
				numero: true,
				fecha: true,
				fechaFactura: true,
				facturaFolio: true,
				total: true,
				aplicaciones: { select: { monto: true, creadoEn: true } }
			}
		}),
		prisma.pago.findMany({
			where: { clienteId: cliente.id },
			select: {
				id: true,
				monto: true,
				fecha: true,
				metodo: true,
				referencia: true,
				creadoEn: true,
				aplicaciones: { select: { monto: true, creadoEn: true } }
			}
		}),
		prisma.aplicacionPago.findMany({
			where: { pago: { clienteId: cliente.id } },
			select: {
				id: true,
				monto: true,
				creadoEn: true,
				cotizacion: { select: { numero: true } },
				pago: {
					select: {
						creadoEn: true,
						metodo: true,
						referencia: true
					}
				}
			}
		})
	]);

	/** @param {{ fechaFactura: Date | null, fecha: Date }} factura */
	const fechaMovimientoFactura = (factura) => factura.fechaFactura ?? factura.fecha;

	let saldoInicial = 0;
	for (const factura of facturas) {
		if (fechaMovimientoFactura(factura).getTime() < filtros.desdeDate.getTime()) {
			saldoInicial = redondear(saldoInicial + Number(factura.total));
		}
	}
	for (const aplicacion of aplicaciones) {
		if (aplicacion.creadoEn.getTime() < filtros.desdeDate.getTime()) {
			saldoInicial = redondear(saldoInicial - Number(aplicacion.monto));
		}
	}
	saldoInicial = redondear(Math.max(0, saldoInicial));

	/** @type {{ fecha: Date, concepto: string, tipo: string, cargo: number | null, abono: number | null, saldo: number }[]} */
	const movimientos = [];

	for (const factura of facturas) {
		const fecha = fechaMovimientoFactura(factura);
		if (fecha.getTime() < filtros.desdeDate.getTime() || fecha.getTime() > filtros.hastaDate.getTime()) {
			continue;
		}
		movimientos.push({
			fecha,
			concepto: `Factura ${factura.numero}${factura.facturaFolio ? ` (${factura.facturaFolio})` : ''}`,
			tipo: 'Factura',
			cargo: redondear(Number(factura.total)),
			abono: null,
			saldo: 0
		});
	}

	for (const aplicacion of aplicaciones) {
		if (
			aplicacion.creadoEn.getTime() < filtros.desdeDate.getTime() ||
			aplicacion.creadoEn.getTime() > filtros.hastaDate.getTime()
		) {
			continue;
		}
		const esFavor = Math.abs(aplicacion.creadoEn.getTime() - aplicacion.pago.creadoEn.getTime()) > 60_000;
		movimientos.push({
			fecha: aplicacion.creadoEn,
			concepto: esFavor
				? `Aplicación de saldo a favor → ${aplicacion.cotizacion.numero}`
				: `Pago ${etiquetaMetodo(aplicacion.pago.metodo)}${
						aplicacion.pago.referencia ? ` · ${aplicacion.pago.referencia}` : ''
					} → ${aplicacion.cotizacion.numero}`,
			tipo: esFavor ? 'Aplicación saldo a favor' : 'Pago',
			cargo: null,
			abono: redondear(Number(aplicacion.monto)),
			saldo: 0
		});
	}

	movimientos.sort(
		(a, b) => a.fecha.getTime() - b.fecha.getTime() || a.concepto.localeCompare(b.concepto, 'es')
	);

	let saldo = saldoInicial;
	for (const movimiento of movimientos) {
		if (movimiento.cargo != null) saldo = redondear(saldo + movimiento.cargo);
		if (movimiento.abono != null) saldo = redondear(Math.max(0, saldo - movimiento.abono));
		movimiento.saldo = saldo;
	}

	const pagosHasta = pagos
		.filter((pago) => pago.fecha.getTime() <= filtros.hastaDate.getTime())
		.map((pago) => ({
			...pago,
			aplicaciones: pago.aplicaciones.filter((a) => a.creadoEn.getTime() <= filtros.hastaDate.getTime())
		}));
	const saldoAFavor = creditoSinAplicar(pagosHasta);

	const carteraActual = redondear(
		facturas.reduce((suma, factura) => suma + desgloseSaldo(factura).saldoPendiente, 0)
	);

	return {
		titulo: 'Estado de cuenta por cliente',
		archivo: 'estado-cuenta',
		cliente,
		saldoInicial,
		saldoFinal: saldo,
		saldoAFavor,
		carteraActual,
		columnas: [
			{ key: 'fecha', header: 'Fecha', tipo: 'fecha' },
			{ key: 'tipo', header: 'Tipo', tipo: 'texto' },
			{ key: 'concepto', header: 'Concepto', tipo: 'texto' },
			{ key: 'cargo', header: 'Cargo', tipo: 'moneda' },
			{ key: 'abono', header: 'Abono', tipo: 'moneda' },
			{ key: 'saldo', header: 'Saldo', tipo: 'moneda' }
		],
		filas: movimientos,
		resumen: [
			{ etiqueta: 'Saldo inicial', cantidad: null, monto: saldoInicial },
			{ etiqueta: 'Saldo final', cantidad: null, monto: saldo, fuerte: true },
			{ etiqueta: 'Saldo a favor disponible', cantidad: null, monto: saldoAFavor },
			{ etiqueta: 'Cartera pendiente actual', cantidad: null, monto: carteraActual }
		],
		landscape: true,
		clienteNombre: cliente.empresa ? `${cliente.nombre} · ${cliente.empresa}` : cliente.nombre
	};
}
