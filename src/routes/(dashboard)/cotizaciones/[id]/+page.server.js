import { error, fail } from '@sveltejs/kit';
import { TRANSICIONES, redondear } from '#lib/cotizacion';
import { sendEmail } from '#lib/email';
import { templateCotizacionEnviada } from '#lib/emailTemplates';
import { estadoSchema, fechaPrisma, pagoSchema, usuarioHistorial } from '#lib/server/cotizacion';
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
			aplicaciones: true,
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
	const pagado = redondear(
		cotizacion.aplicaciones.reduce((suma, aplicacion) => suma + Number(aplicacion.monto), 0)
	);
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
			facturaFolio: cotizacion.facturaFolio,
			fechaFactura: cotizacion.fechaFactura ? cotizacion.fechaFactura.toISOString() : null,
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
			usuarioNombre: entrada.usuarioNombre,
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
	cambiarEstado: async ({ request, params, locals }) => {
		const formData = await request.formData();
		const destino = estadoSchema.safeParse(String(formData.get('estado') ?? ''));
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

		const usuario = await usuarioHistorial(locals.userId);
		/** @type {string | null} */
		let nota = null;
		/** @type {{ facturaFolio?: string, fechaFactura?: Date }} */
		const datosFactura = {};

		if (destino.data === 'RECHAZADA') {
			const motivo = String(formData.get('motivo') ?? '').trim();
			nota = motivo || null;
		}

		if (destino.data === 'FACTURADA') {
			const folio = String(formData.get('facturaFolio') ?? '').trim();
			const fechaFactura = String(formData.get('fechaFactura') ?? '').trim();
			if (!folio) return fail(400, { error: 'Indica el número de factura o el UUID del CFDI.' });
			if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaFactura)) {
				return fail(400, { error: 'La fecha de factura no es válida.' });
			}
			datosFactura.facturaFolio = folio;
			datosFactura.fechaFactura = fechaPrisma(fechaFactura);
			nota = `Factura ${folio}`;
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
			nota = ok
				? `Correo enviado a ${actual.cliente.correo}`
				: `Error al enviar correo: ${errorCorreo}`;

			await prisma.historialCot.create({
				data: {
					cotizacionId: actual.id,
					estadoAnterior: actual.estado,
					estadoNuevo: 'ENVIADA',
					nota,
					...usuario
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
				data: { estado: destino.data, ...datosFactura }
			}),
			prisma.historialCot.create({
				data: {
					cotizacionId: actual.id,
					estadoAnterior: actual.estado,
					estadoNuevo: destino.data,
					nota,
					...usuario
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
		if (actual.estado !== 'FACTURADA') {
			return fail(400, {
				accion: 'registrarPago',
				error: 'Solo se aceptan pagos sobre cotizaciones facturadas'
			});
		}

		const saldoPendiente = await prisma.$transaction(async (tx) => {
			const pago = await tx.pago.create({
				data: {
					clienteId: actual.clienteId,
					cotizacionId: actual.id,
					monto: parsed.data.monto,
					fecha: fechaPrisma(parsed.data.fecha),
					metodo: parsed.data.metodo,
					referencia: parsed.data.referencia
				}
			});

			const suma = await tx.aplicacionPago.aggregate({
				where: { cotizacionId: actual.id },
				_sum: { monto: true }
			});
			const aplicado = redondear(Number(suma._sum.monto ?? 0));
			const total = redondear(Number(actual.total));
			const pendienteAntes = redondear(Math.max(0, total - aplicado));
			const aplicar = redondear(Math.min(parsed.data.monto, pendienteAntes));
			if (aplicar > 0) {
				await tx.aplicacionPago.create({
					data: { pagoId: pago.id, cotizacionId: actual.id, monto: aplicar }
				});
			}

			return redondear(pendienteAntes - aplicar);
		});

		return { success: true, accion: 'registrarPago', saldoPendiente };
	},

	eliminarPago: async ({ request, params }) => {
		const pagoId = String((await request.formData()).get('pagoId') ?? '');
		if (!pagoId) return fail(400, { accion: 'eliminarPago', error: 'Falta el pago a eliminar' });

		const actual = await prisma.cotizacion.findUnique({ where: { id: params.id } });
		if (!actual) error(404, 'Cotización no encontrada');

		const pago = await prisma.pago.findFirst({
			where: { id: pagoId, cotizacionId: actual.id }
		});
		if (!pago) return fail(400, { accion: 'eliminarPago', error: 'El pago no pertenece a esta cotización' });

		const saldoPendiente = await prisma.$transaction(async (tx) => {
			await tx.pago.delete({ where: { id: pago.id } });
			const suma = await tx.aplicacionPago.aggregate({
				where: { cotizacionId: actual.id },
				_sum: { monto: true }
			});
			const pagado = redondear(Number(suma._sum.monto ?? 0));
			return redondear(Math.max(0, redondear(Number(actual.total)) - pagado));
		});

		return { success: true, accion: 'eliminarPago', saldoPendiente };
	}
};
