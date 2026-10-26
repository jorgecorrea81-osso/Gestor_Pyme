import { fail, redirect } from '@sveltejs/kit';
import { Prisma } from '@prisma/client';
import { enviarCotizacion } from '#lib/server/correo';
import {
	conceptosPersistidos,
	erroresZod,
	fechaPrisma,
	siguienteNumero,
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
	guardar: async ({ request }) => {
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
		const year = Number(parsed.data.fecha.slice(0, 4));

		/** @type {{ id: string, numero: string }} */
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
				await tx.historialCot.create({
					data: {
						cotizacionId: cotizacion.id,
						estadoNuevo: estado,
						nota: estado === 'ENVIADA' ? 'Creada y enviada al cliente' : 'Creada como borrador'
					}
				});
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
			const envio = await enviarCotizacion({
				cliente,
				cotizacion: { numero: creada.numero, subtotal, iva, total },
				conceptos: filas
			});
			if (!envio.ok) {
				redirect(303, `/cotizaciones/${creada.id}?aviso=correo`);
			}
		}

		redirect(303, `/cotizaciones/${creada.id}`);
	}
};
