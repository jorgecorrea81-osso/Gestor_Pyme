import { error, fail, redirect } from '@sveltejs/kit';
import { sendEmail } from '#lib/email';
import { archivoPdfCorreo } from '#lib/server/pdf-cotizacion';
import { redondear } from '#lib/cotizacion';
import { templateCotizacionEnviada } from '#lib/emailTemplates';
import {
	conceptosPersistidos,
	erroresZod,
	fechaPrisma,
	usuarioHistorial,
	validarGuardar,
	valoresGuardar
} from '#lib/server/cotizacion';
import { prisma } from '#lib/server/prisma';

/** @param {Date | null | undefined} valor */
function fechaInput(valor) {
	if (!valor) return '';
	const anio = valor.getUTCFullYear();
	const mes = String(valor.getUTCMonth() + 1).padStart(2, '0');
	const dia = String(valor.getUTCDate()).padStart(2, '0');
	return `${anio}-${mes}-${dia}`;
}

/** @param {{ monto: { toString(): string } | number | string }[]} pagos */
function totalPagado(pagos) {
	return redondear(pagos.reduce((suma, pago) => suma + Number(pago.monto), 0));
}

class EdicionError extends Error {
	/** @param {'missing' | 'no-editable' | 'pagado' | 'cliente'} codigo */
	constructor(codigo) {
		super(codigo);
		this.codigo = codigo;
	}
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params }) {
	const cotizacion = await prisma.cotizacion.findUnique({
		where: { id: params.id },
		include: { conceptos: { orderBy: { id: 'asc' } } }
	});
	if (!cotizacion) error(404, 'Cotización no encontrada');
	if (cotizacion.estado !== 'BORRADOR' && cotizacion.estado !== 'RECHAZADA') {
		redirect(303, `/cotizaciones/${params.id}`);
	}

	const clientes = await prisma.cliente.findMany({
		where: { activo: true },
		orderBy: { nombre: 'asc' },
		select: { id: true, nombre: true, empresa: true }
	});

	return {
		id: cotizacion.id,
		numero: cotizacion.numero,
		estado: cotizacion.estado,
		clientes,
		valores: {
			clienteId: cotizacion.clienteId,
			fecha: fechaInput(cotizacion.fecha),
			vencimiento: fechaInput(cotizacion.vencimiento),
			conceptos: cotizacion.conceptos.map((concepto) => ({
				descripcion: concepto.descripcion,
				cantidad: Number(concepto.cantidad),
				precio: Number(concepto.precioUnitario)
			}))
		}
	};
}

/** @type {import('./$types').Actions} */
export const actions = {
	actualizar: async ({ request, params, locals }) => {
		const values = valoresGuardar(await request.formData());
		const parsed = validarGuardar(values);
		if (!parsed.success) {
			return fail(400, { errors: erroresZod(parsed.error), values });
		}

		const cliente = await prisma.cliente.findFirst({
			where: { id: parsed.data.clienteId, activo: true }
		});
		if (!cliente) {
			return fail(400, {
				errors: { clienteId: 'Selecciona un cliente activo' },
				values
			});
		}

		const { filas, subtotal, iva, total } = conceptosPersistidos(parsed.data.conceptos);
		const enviar = parsed.data.intencion === 'enviar';
		const usuario = await usuarioHistorial(locals.userId);

		/** @type {{ numero: string, vencimiento: Date | null, notas: string | null, estadoAnterior: 'BORRADOR' | 'RECHAZADA' }} */
		let guardada;
		try {
			guardada = await prisma.$transaction(async (tx) => {
				const actual = await tx.cotizacion.findUnique({
					where: { id: params.id },
					include: { pagos: true }
				});
				if (!actual) throw new EdicionError('missing');
				if (actual.estado !== 'BORRADOR' && actual.estado !== 'RECHAZADA') {
					throw new EdicionError('no-editable');
				}
				if (total < totalPagado(actual.pagos)) throw new EdicionError('pagado');

				const clienteActivo = await tx.cliente.findFirst({
					where: { id: parsed.data.clienteId, activo: true }
				});
				if (!clienteActivo) throw new EdicionError('cliente');

				const vencimiento = parsed.data.vencimiento ? fechaPrisma(parsed.data.vencimiento) : null;
				const estado = enviar ? 'ENVIADA' : actual.estado;
				await tx.cotizacion.update({
					where: { id: actual.id },
					data: {
						clienteId: clienteActivo.id,
						estado,
						fecha: fechaPrisma(parsed.data.fecha),
						vencimiento,
						subtotal,
						iva,
						total
					}
				});
				await tx.concepto.deleteMany({ where: { cotizacionId: actual.id } });
				await tx.concepto.createMany({
					data: filas.map((fila) => ({ ...fila, cotizacionId: actual.id }))
				});
				if (estado !== 'ENVIADA') {
					await tx.historialCot.create({
						data: {
							cotizacionId: actual.id,
							estadoAnterior: actual.estado,
							estadoNuevo: actual.estado,
							nota: actual.estado === 'RECHAZADA' ? 'Cotización actualizada' : 'Borrador actualizado',
							...usuario
						}
					});
				}
				return {
					numero: actual.numero,
					vencimiento,
					notas: actual.notas,
					estadoAnterior: actual.estado
				};
			});
		} catch (err) {
			if (err instanceof EdicionError) {
				if (err.codigo === 'missing') error(404, 'Cotización no encontrada');
				if (err.codigo === 'no-editable') redirect(303, `/cotizaciones/${params.id}`);
				if (err.codigo === 'pagado') {
					return fail(400, {
						errors: { form: 'El total no puede ser menor a lo ya pagado.' },
						values
					});
				}
				return fail(400, {
					errors: { clienteId: 'Selecciona un cliente activo' },
					values
				});
			}
			throw err;
		}

		if (enviar) {
			const html = templateCotizacionEnviada({
				cliente,
				cotizacion: {
					numero: guardada.numero,
					subtotal,
					iva,
					total,
					vencimiento: guardada.vencimiento,
					notas: guardada.notas
				},
				conceptos: filas
			});
			const { archivo, aviso } = await archivoPdfCorreo({
				numero: guardada.numero,
				estado: 'ENVIADA',
				fecha: fechaPrisma(parsed.data.fecha),
				vencimiento: guardada.vencimiento,
				subtotal,
				iva,
				total,
				cliente,
				conceptos: filas
			});
			const { ok, error: errorCorreo } = await sendEmail({
				to: cliente.correo,
				subject: `Cotización ${guardada.numero} — ${total} MXN`,
				html,
				attachments: archivo ? [archivo] : undefined
			});
			const notaCorreo = ok
				? `Correo enviado a ${cliente.correo}`
				: `Error al enviar correo: ${errorCorreo}`;
			await prisma.historialCot.create({
				data: {
					cotizacionId: params.id,
					estadoAnterior: guardada.estadoAnterior,
					estadoNuevo: 'ENVIADA',
					nota: aviso ? `${notaCorreo}. Sin PDF adjunto: ${aviso}` : notaCorreo,
					...usuario
				}
			});
			if (!ok) redirect(303, `/cotizaciones/${params.id}?aviso=correo`);
		}

		redirect(303, `/cotizaciones/${params.id}`);
	}
};
