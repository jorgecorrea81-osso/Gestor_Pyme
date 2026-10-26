import { fail } from '@sveltejs/kit';
import { redondear } from '#lib/cotizacion';
import { sendEmail } from '#lib/email';
import { templateRecordatorioPago } from '#lib/emailTemplates';
import { prisma } from '#lib/server/prisma';

/** @param {Date} fecha */
function diasTranscurridos(fecha) {
	const hoy = new Date();
	const inicioHoy = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
	const inicio = Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate());
	return Math.max(0, Math.round((inicioHoy - inicio) / 86400000));
}

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const cotizaciones = await prisma.cotizacion.findMany({
		where: { estado: { in: ['APROBADA', 'FACTURADA'] } },
		include: { cliente: true, pagos: true }
	});

	const cartera = cotizaciones
		.map((cotizacion) => {
			const total = redondear(cotizacion.total);
			const pagado = redondear(cotizacion.pagos.reduce((suma, pago) => suma + Number(pago.monto), 0));
			const saldoPendiente = redondear(total - pagado);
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
					nombre: cotizacion.cliente.nombre,
					empresa: cotizacion.cliente.empresa
				}
			};
		})
		.filter((cotizacion) => cotizacion.saldoPendiente > 0)
		.sort((a, b) => b.dias - a.dias);

	return {
		cartera,
		carteraTotal: redondear(cartera.reduce((suma, cotizacion) => suma + cotizacion.saldoPendiente, 0))
	};
}

/** @type {import('./$types').Actions} */
export const actions = {
	enviarRecordatorio: async ({ request }) => {
		const id = String((await request.formData()).get('id') ?? '');
		const cotizacion = await prisma.cotizacion.findUnique({
			where: { id },
			include: { cliente: true, pagos: true }
		});
		if (!cotizacion || (cotizacion.estado !== 'APROBADA' && cotizacion.estado !== 'FACTURADA')) {
			return fail(400, { error: 'La cotización no está en cartera' });
		}

		const total = redondear(cotizacion.total);
		const pagado = redondear(cotizacion.pagos.reduce((suma, pago) => suma + Number(pago.monto), 0));
		const pendiente = redondear(total - pagado);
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
