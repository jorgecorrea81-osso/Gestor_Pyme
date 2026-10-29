import { fail, redirect } from '@sveltejs/kit';
import { Prisma } from '@prisma/client';
import { sendEmail } from '#lib/email';
import { archivoPdfCorreo } from '#lib/server/pdf-cotizacion';
import { templateCotizacionEnviada } from '#lib/emailTemplates';
import {
	conceptosPersistidos,
	erroresZod,
	fechaPrisma,
	siguienteNumero,
	usuarioHistorial,
	validarGuardar,
	valoresGuardar
} from '#lib/server/cotizacion';
import { prisma } from '#lib/server/prisma';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const year = new Date().getFullYear();
	const [clientes, numero] = await Promise.all([
		prisma.cliente.findMany({
			where: { activo: true },
			orderBy: { nombre: 'asc' },
			select: { id: true, nombre: true, empresa: true }
		}),
		siguienteNumero(prisma, year)
	]);

	return { clientes, numero };
}

/** @type {import('./$types').Actions} */
export const actions = {
	guardar: async ({ request, locals }) => {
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

		const estado = parsed.data.intencion === 'enviar' ? 'ENVIADA' : 'BORRADOR';
		const { filas, subtotal, iva, total } = conceptosPersistidos(parsed.data.conceptos);
		const usuario = await usuarioHistorial(locals.userId);
		const year = Number(parsed.data.fecha.slice(0, 4));

		/** @type {{ id: string, numero: string, vencimiento: Date | null, notas: string | null }} */
		let creada;
		try {
			creada = await prisma.$transaction(async (tx) => {
				const numero = await siguienteNumero(tx, year);
				const cotizacion = await tx.cotizacion.create({
					data: {
						numero,
						clienteId: cliente.id,
						estado,
						fecha: fechaPrisma(parsed.data.fecha),
						vencimiento: parsed.data.vencimiento ? fechaPrisma(parsed.data.vencimiento) : null,
						subtotal,
						iva,
						total
					}
				});
				await tx.concepto.createMany({
					data: filas.map((fila) => ({ ...fila, cotizacionId: cotizacion.id }))
				});
				if (estado !== 'ENVIADA') {
					await tx.historialCot.create({
						data: {
							cotizacionId: cotizacion.id,
							estadoNuevo: estado,
							nota: 'Creada como borrador',
							...usuario
						}
					});
				}
				return cotizacion;
			});
		} catch (error) {
			if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
				return fail(400, {
					errors: { form: 'Ese número de cotización ya existe. Vuelve a intentar.' },
					values
				});
			}
			throw error;
		}

		if (estado === 'ENVIADA') {
			const html = templateCotizacionEnviada({
				cliente,
				cotizacion: {
					numero: creada.numero,
					subtotal,
					iva,
					total,
					vencimiento: creada.vencimiento,
					notas: creada.notas
				},
				conceptos: filas
			});
			const { archivo, aviso } = await archivoPdfCorreo({
				numero: creada.numero,
				estado,
				fecha: fechaPrisma(parsed.data.fecha),
				vencimiento: creada.vencimiento,
				subtotal,
				iva,
				total,
				cliente,
				conceptos: filas
			});
			const { ok, error: errorCorreo } = await sendEmail({
				to: cliente.correo,
				subject: `Cotización ${creada.numero} — ${total} MXN`,
				html,
				attachments: archivo ? [archivo] : undefined
			});
			const notaCorreo = ok
				? `Correo enviado a ${cliente.correo}`
				: `Error al enviar correo: ${errorCorreo}`;
			await prisma.historialCot.create({
				data: {
					cotizacionId: creada.id,
					estadoNuevo: 'ENVIADA',
					nota: aviso ? `${notaCorreo}. Sin PDF adjunto: ${aviso}` : notaCorreo,
					...usuario
				}
			});
			if (!ok) redirect(303, `/cotizaciones/${creada.id}?aviso=correo`);
		}

		redirect(303, `/cotizaciones/${creada.id}`);
	}
};
