import { fail } from '@sveltejs/kit';
import { redondear } from '#lib/cotizacion';
import { sendEmail } from '#lib/email';
import { templateRecordatorioPago } from '#lib/emailTemplates';
import { prisma } from '#lib/server/prisma';
import { ESTADOS_CUENTA, saldosCartera } from '#lib/server/saldo';

/** @param {Date} fecha */
function diasTranscurridos(fecha) {
	const hoy = new Date();
	const inicioHoy = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
	const inicio = Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate());
	return Math.max(0, Math.round((inicioHoy - inicio) / 86400000));
}

/**
 * Agrupa el saldo ya calculado de cada factura.
 * Los seis mayores quedan sueltos y el resto entra en Otros.
 * @param {{ saldoPendiente: number, cliente: { id: string, nombre: string } }[]} cartera
 * @param {number} total
 */
function saldosPorCliente(cartera, total) {
	/** @type {Map<string, { id: string, nombre: string, saldo: number }>} */
	const grupos = new Map();
	for (const fila of cartera) {
		const actual = grupos.get(fila.cliente.id) ?? {
			id: fila.cliente.id,
			nombre: fila.cliente.nombre,
			saldo: 0
		};
		actual.saldo += fila.saldoPendiente;
		grupos.set(fila.cliente.id, actual);
	}

	const ordenados = [...grupos.values()]
		.map((cliente) => ({ ...cliente, saldo: redondear(cliente.saldo) }))
		.filter((cliente) => cliente.saldo > 0)
		.sort((a, b) => b.saldo - a.saldo || a.nombre.localeCompare(b.nombre, 'es'));

	const principales = ordenados.slice(0, 6);
	const resto = ordenados.slice(6);
	const segmentos = principales.map((cliente) => ({
		clave: cliente.id,
		nombre: cliente.nombre,
		saldo: cliente.saldo,
		clienteIds: [cliente.id]
	}));

	if (resto.length > 0) {
		segmentos.push({
			clave: 'otros',
			nombre: 'Otros',
			saldo: redondear(total - principales.reduce((suma, cliente) => suma + cliente.saldo, 0)),
			clienteIds: resto.map((cliente) => cliente.id)
		});
	}

	return segmentos;
}

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const [cotizaciones, pagos] = await Promise.all([
		prisma.cotizacion.findMany({
			where: { estado: { in: ESTADOS_CUENTA } },
			include: { cliente: true, aplicaciones: true }
		}),
		prisma.pago.findMany({
			select: { clienteId: true, monto: true, aplicaciones: { select: { monto: true } } }
		})
	]);
	const saldos = saldosCartera(cotizaciones, pagos);

	const cartera = cotizaciones
		.map((cotizacion) => {
			const ajuste = saldos.get(cotizacion.id) ?? { pagado: 0, saldoPendiente: 0 };
			const total = redondear(Number(cotizacion.total));
			const { pagado, saldoPendiente } = ajuste;
			const dias = diasTranscurridos(cotizacion.fecha);
			return {
				id: cotizacion.id,
				numero: cotizacion.numero,
				fecha: cotizacion.fecha.toISOString(),
				total,
				pagado,
				saldoPendiente,
				dias,
				cliente: {
					id: cotizacion.cliente.id,
					nombre: cotizacion.cliente.nombre,
					empresa: cotizacion.cliente.empresa
				}
			};
		})
		.filter((cotizacion) => cotizacion.saldoPendiente > 0)
		.sort((a, b) => b.dias - a.dias);

	const carteraTotal = redondear(cartera.reduce((suma, cotizacion) => suma + cotizacion.saldoPendiente, 0));

	return {
		cartera,
		carteraTotal,
		saldos: saldosPorCliente(cartera, carteraTotal)
	};
}

/** @type {import('./$types').Actions} */
export const actions = {
	enviarRecordatorio: async ({ request }) => {
		const id = String((await request.formData()).get('id') ?? '');
		const cotizacion = await prisma.cotizacion.findUnique({
			where: { id },
			include: { cliente: true, aplicaciones: true }
		});
		if (!cotizacion || !ESTADOS_CUENTA.includes(cotizacion.estado)) {
			return fail(400, { error: 'La cotización no está en cartera' });
		}

		const [facturas, pagosCliente] = await Promise.all([
			prisma.cotizacion.findMany({
				where: { clienteId: cotizacion.clienteId, estado: { in: ESTADOS_CUENTA } },
				include: { aplicaciones: true }
			}),
			prisma.pago.findMany({
				where: { clienteId: cotizacion.clienteId },
				select: { clienteId: true, monto: true, aplicaciones: { select: { monto: true } } }
			})
		]);
		const pendiente = saldosCartera(facturas, pagosCliente).get(cotizacion.id)?.saldoPendiente ?? 0;
		if (pendiente <= 0) return fail(400, { error: 'Esta cotización no tiene saldo pendiente' });

		const html = templateRecordatorioPago({
			cliente: cotizacion.cliente,
			cotizacion,
			saldoPendiente: pendiente
		});
		const envio = await sendEmail({
			to: cotizacion.cliente.correo,
			subject: `Recordatorio de pago ${cotizacion.numero}`,
			html
		});
		if (!envio.ok) return fail(400, { error: 'No se pudo enviar el recordatorio' });

		return { success: true, numero: cotizacion.numero };
	}
};
