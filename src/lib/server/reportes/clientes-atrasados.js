import { redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';
import { ESTADOS_CUENTA, desgloseSaldo, saldosCartera } from '#lib/server/saldo';
import { diasTranscurridos } from '#lib/server/reportes/fechas.js';

/**
 * Clientes con facturas de más de 30 días con saldo.
 * @param {{ clienteId?: string }} filtros
 */
export async function reporteClientesAtrasados(filtros) {
	const cotizaciones = await prisma.cotizacion.findMany({
		where: {
			estado: { in: ESTADOS_CUENTA },
			...(filtros.clienteId ? { clienteId: filtros.clienteId } : {})
		},
		select: {
			id: true,
			numero: true,
			fecha: true,
			total: true,
			cliente: {
				select: {
					id: true,
					nombre: true,
					empresa: true,
					rfc: true,
					correo: true,
					telefono: true
				}
			},
			aplicaciones: { select: { monto: true } }
		}
	});

	const saldos = saldosCartera(cotizaciones);

	/** @type {Map<string, {
	 *   cliente: string,
	 *   rfc: string,
	 *   correo: string,
	 *   telefono: string,
	 *   facturas: number,
	 *   saldoVencido: number,
	 *   facturaAntigua: string,
	 *   diasAtraso: number
	 * }>} */
	const porCliente = new Map();

	for (const cotizacion of cotizaciones) {
		const ajuste = saldos.get(cotizacion.id) ?? desgloseSaldo(cotizacion);
		if (ajuste.saldoPendiente <= 0) continue;
		const dias = diasTranscurridos(cotizacion.fecha);
		if (dias <= 30) continue;

		const actual = porCliente.get(cotizacion.cliente.id) ?? {
			cliente: cotizacion.cliente.empresa
				? `${cotizacion.cliente.nombre} · ${cotizacion.cliente.empresa}`
				: cotizacion.cliente.nombre,
			rfc: cotizacion.cliente.rfc || '—',
			correo: cotizacion.cliente.correo,
			telefono: cotizacion.cliente.telefono || '—',
			facturas: 0,
			saldoVencido: 0,
			facturaAntigua: cotizacion.numero,
			diasAtraso: dias
		};
		actual.facturas += 1;
		actual.saldoVencido = redondear(actual.saldoVencido + ajuste.saldoPendiente);
		if (dias > actual.diasAtraso) {
			actual.diasAtraso = dias;
			actual.facturaAntigua = cotizacion.numero;
		}
		porCliente.set(cotizacion.cliente.id, actual);
	}

	const filas = [...porCliente.values()].sort(
		(a, b) => b.saldoVencido - a.saldoVencido || a.cliente.localeCompare(b.cliente, 'es')
	);

	return {
		titulo: 'Clientes con pagos atrasados',
		archivo: 'clientes-atrasados',
		columnas: [
			{ key: 'cliente', header: 'Cliente', tipo: 'texto' },
			{ key: 'rfc', header: 'RFC', tipo: 'texto' },
			{ key: 'correo', header: 'Correo', tipo: 'texto' },
			{ key: 'telefono', header: 'Teléfono', tipo: 'texto' },
			{ key: 'facturas', header: 'Facturas vencidas', tipo: 'numero' },
			{ key: 'saldoVencido', header: 'Saldo vencido', tipo: 'moneda' },
			{ key: 'facturaAntigua', header: 'Factura más antigua', tipo: 'texto' },
			{ key: 'diasAtraso', header: 'Días de atraso', tipo: 'numero' }
		],
		filas,
		resumen: [
			{
				etiqueta: 'Total',
				cantidad: filas.length,
				monto: redondear(filas.reduce((suma, fila) => suma + fila.saldoVencido, 0)),
				fuerte: true
			}
		],
		landscape: false
	};
}
