import { redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';
import { creditoSinAplicar } from '#lib/server/saldo';

/**
 * @param {{ clienteId?: string }} filtros
 */
export async function reporteSaldosFavor(filtros) {
	const pagos = await prisma.pago.findMany({
		where: filtros.clienteId ? { clienteId: filtros.clienteId } : undefined,
		select: {
			clienteId: true,
			monto: true,
			cliente: { select: { id: true, nombre: true, empresa: true, rfc: true, correo: true } },
			aplicaciones: { select: { monto: true } }
		}
	});

	/** @type {Map<string, { cliente: string, rfc: string, correo: string, pagos: typeof pagos }>} */
	const porCliente = new Map();
	for (const pago of pagos) {
		const actual = porCliente.get(pago.clienteId) ?? {
			cliente: pago.cliente.empresa
				? `${pago.cliente.nombre} · ${pago.cliente.empresa}`
				: pago.cliente.nombre,
			rfc: pago.cliente.rfc || '—',
			correo: pago.cliente.correo,
			pagos: []
		};
		actual.pagos.push(pago);
		porCliente.set(pago.clienteId, actual);
	}

	const filas = [...porCliente.values()]
		.map((cliente) => ({
			cliente: cliente.cliente,
			rfc: cliente.rfc,
			correo: cliente.correo,
			credito: creditoSinAplicar(cliente.pagos)
		}))
		.filter((fila) => fila.credito > 0)
		.sort((a, b) => b.credito - a.credito || a.cliente.localeCompare(b.cliente, 'es'));

	return {
		titulo: 'Saldos a favor',
		archivo: 'saldos-favor',
		columnas: [
			{ key: 'cliente', header: 'Cliente', tipo: 'texto' },
			{ key: 'rfc', header: 'RFC', tipo: 'texto' },
			{ key: 'correo', header: 'Correo', tipo: 'texto' },
			{ key: 'credito', header: 'Saldo a favor', tipo: 'moneda' }
		],
		filas,
		resumen: [
			{
				etiqueta: 'Total disponible',
				cantidad: filas.length,
				monto: redondear(filas.reduce((suma, fila) => suma + fila.credito, 0)),
				fuerte: true
			}
		],
		landscape: false
	};
}
