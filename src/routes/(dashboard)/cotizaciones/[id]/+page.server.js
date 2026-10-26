import { error, fail } from '@sveltejs/kit';
import { TRANSICIONES, redondear } from '#lib/cotizacion';
import { sendEmail } from '#lib/email';
import { templateCotizacionEnviada } from '#lib/emailTemplates';
import { estadoSchema, fechaPrisma, pagoSchema } from '#lib/server/cotizacion';
import { prisma } from '#lib/server/prisma';

/** @param {import('@prisma/client').Decimal | number | string} valor */
function monto(valor) {
	return redondear(valor);
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params }) {
	const cotizacion = await prisma.cotizacion.findUnique({
		where: { id: params.id },
		include: {
			cliente: true,
			conceptos: { orderBy: { id: 'asc' } },
			pagos: { orderBy: { fecha: 'desc' } },
			historial: { orderBy: { creadoEn: 'desc' } }
		}
	});

	if (!cotizacion) error(404, 'Cotización no encontrada');

	const conceptos = cotizacion.conceptos.map((concepto) => ({
		id: concepto.id,
		descripcion: concepto.descripcion,
		cantidad: monto(concepto.cantidad),
		precioUnitario: monto(concepto.precioUnitario),
		subtotal: monto(concepto.subtotal)
	}));
	const pagos = cotizacion.pagos.map((pago) => ({
		id: pago.id,
		monto: monto(pago.monto),
		fecha: pago.fecha.toISOString(),
		metodo: pago.metodo,
		referencia: pago.referencia
	}));
	const pagado = redondear(pagos.reduce((suma, pago) => suma + pago.monto, 0));
	const total = monto(cotizacion.total);

	return {
		cotizacion: {
			id: cotizacion.id,
			numero: cotizacion.numero,
			estado: cotizacion.estado,
			fecha: cotizacion.fecha.toISOString(),
			vencimiento: cotizacion.vencimiento ? cotizacion.vencimiento.toISOString() : null,
			subtotal: monto(cotizacion.subtotal),
			iva: monto(cotizacion.iva),
			total,
			notas: cotizacion.notas,
			cliente: {
				id: cotizacion.cliente.id,
				nombre: cotizacion.cliente.nombre,
				empresa: cotizacion.cliente.empresa,
				correo: cotizacion.cliente.correo
			}
		},
		conceptos,
		pagos,
		historial: cotizacion.historial.map((entrada) => ({
			id: entrada.id,
			estadoAnterior: entrada.estadoAnterior,
			estadoNuevo: entrada.estadoNuevo,
			nota: entrada.nota,
			creadoEn: entrada.creadoEn.toISOString()
		})),
		resumen: {
			pagado,
			pendiente: redondear(Math.max(0, total - pagado))
		},
		transiciones: TRANSICIONES[cotizacion.estado] ?? []
	};
}

/** @type {import('./$types').Actions} */
export const actions = {
	cambiarEstado: async ({ request, params }) => {
		const destino = estadoSchema.safeParse(String((await request.formData()).get('estado') ?? ''));
		if (!destino.success) return fail(400, { error: 'Estado no válido' });

		const actual = await prisma.cotizacion.findUnique({
			where: { id: params.id },
			include: { cliente: true, conceptos: true }
		});
		if (!actual) error(404, 'Cotización no encontrada');

		const permitidas = TRANSICIONES[actual.estado] ?? [];
		if (!permitidas.includes(destino.data)) {
			return fail(400, { error: `No se puede pasar de ${actual.estado} a ${destino.data}.` });
		}

		if (destino.data === 'ENVIADA') {
			await prisma.cotizacion.update({
				where: { id: actual.id },
				data: { estado: 'ENVIADA' }
			});

			const html = templateCotizacionEnviada({
				cliente: actual.cliente,
				cotizacion: {
					numero: actual.numero,
					subtotal: Number(actual.subtotal),
					iva: Number(actual.iva),
					total: Number(actual.total),
					vencimiento: actual.vencimiento,
					notas: actual.notas
				},
				conceptos: actual.conceptos.map((concepto) => ({
					descripcion: concepto.descripcion,
					cantidad: Number(concepto.cantidad),
					precioUnitario: Number(concepto.precioUnitario),
					subtotal: Number(concepto.subtotal)
				}))
			});
			const { ok, error: errorCorreo } = await sendEmail({
				to: actual.cliente.correo,
				subject: `Cotización ${actual.numero} — ${Number(actual.total)} MXN`,
				html
			});

			await prisma.historialCot.create({
				data: {
					cotizacionId: actual.id,
					estadoAnterior: actual.estado,
					estadoNuevo: 'ENVIADA',
					nota: ok
						? `Correo enviado a ${actual.cliente.correo}`
						: `Error al enviar correo: ${errorCorreo}`
				}
			});

			if (!ok) {
				return { success: true, aviso: 'El estado cambió, pero el correo no se envió.' };
			}
			return { success: true };
		}

		await prisma.$transaction([
			prisma.cotizacion.update({
				where: { id: actual.id },
				data: { estado: destino.data }
			}),
			prisma.historialCot.create({
				data: {
					cotizacionId: actual.id,
					estadoAnterior: actual.estado,
					estadoNuevo: destino.data
				}
			})
		]);

		return { success: true };
	},

	registrarPago: async ({ request, params }) => {
		const formData = await request.formData();
		const parsed = pagoSchema.safeParse({
			monto: formData.get('monto'),
			fecha: formData.get('fecha'),
			metodo: formData.get('metodo'),
			referencia: formData.get('referencia')
		});
		if (!parsed.success) {
			return fail(400, {
				accion: 'registrarPago',
				error: parsed.error.issues[0]?.message ?? 'Revisa el pago'
			});
		}

		const actual = await prisma.cotizacion.findUnique({ where: { id: params.id } });
		if (!actual) error(404, 'Cotización no encontrada');
		if (actual.estado === 'RECHAZADA' || actual.estado === 'PAGADA') {
			return fail(400, {
				accion: 'registrarPago',
				error: 'Esta cotización no admite pagos'
			});
		}

		const saldoPendiente = await prisma.$transaction(async (tx) => {
			await tx.pago.create({
				data: {
					cotizacionId: actual.id,
					monto: parsed.data.monto,
					fecha: fechaPrisma(parsed.data.fecha),
					metodo: parsed.data.metodo,
					referencia: parsed.data.referencia
				}
			});

			const suma = await tx.pago.aggregate({
				where: { cotizacionId: actual.id },
				_sum: { monto: true }
			});
			const pagado = redondear(Number(suma._sum.monto ?? 0));
			const total = redondear(Number(actual.total));
			const pendiente = redondear(Math.max(0, total - pagado));

			if (pagado >= total && actual.estado !== 'PAGADA') {
				await tx.cotizacion.update({
					where: { id: actual.id },
					data: { estado: 'PAGADA' }
				});
				await tx.historialCot.create({
					data: {
						cotizacionId: actual.id,
						estadoAnterior: actual.estado,
						estadoNuevo: 'PAGADA',
						nota: 'Los pagos cubren el total'
					}
				});
			}

			return pendiente;
		});

		return { success: true, accion: 'registrarPago', saldoPendiente };
	},

	eliminarPago: async ({ request, params }) => {
		const pagoId = String((await request.formData()).get('pagoId') ?? '');
		if (!pagoId) return fail(400, { accion: 'eliminarPago', error: 'Falta el pago a eliminar' });

		const actual = await prisma.cotizacion.findUnique({ where: { id: params.id } });
		if (!actual) error(404, 'Cotización no encontrada');
		if (actual.estado === 'PAGADA') {
			return fail(400, {
				accion: 'eliminarPago',
				error: 'No se puede eliminar un pago de una cotización pagada'
			});
		}

		const pago = await prisma.pago.findFirst({
			where: { id: pagoId, cotizacionId: actual.id }
		});
		if (!pago) return fail(400, { accion: 'eliminarPago', error: 'El pago no pertenece a esta cotización' });

		const saldoPendiente = await prisma.$transaction(async (tx) => {
			await tx.pago.delete({ where: { id: pago.id } });
			const suma = await tx.pago.aggregate({
				where: { cotizacionId: actual.id },
				_sum: { monto: true }
			});
			const pagado = redondear(Number(suma._sum.monto ?? 0));
			return redondear(Math.max(0, redondear(Number(actual.total)) - pagado));
		});

		return { success: true, accion: 'eliminarPago', saldoPendiente };
	}
};
