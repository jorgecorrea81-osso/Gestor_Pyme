import { fail } from '@sveltejs/kit';
import { Prisma } from '@prisma/client';
import { erroresCliente, validarCliente, valoresCliente } from '#lib/server/cliente';
import { prisma } from '#lib/server/prisma';

/** @type {import('./$types').PageServerLoad} */
export async function load({ depends }) {
	depends('app:clientes');

	const clientes = await prisma.cliente.findMany({
		where: { activo: true },
		orderBy: { creadoEn: 'desc' }
	});

	return {
		clientes: clientes.map((cliente) => ({
			id: cliente.id,
			nombre: cliente.nombre,
			empresa: cliente.empresa,
			rfc: cliente.rfc,
			correo: cliente.correo,
			telefono: cliente.telefono,
			direccion: cliente.direccion,
			notas: cliente.notas,
			activo: cliente.activo,
			creadoEn: cliente.creadoEn.toISOString()
		}))
	};
}

/**
 * @param {'crear' | 'editar'} accion
 * @param {ReturnType<typeof valoresCliente>} values
 * @param {import('zod').ZodError} error
 */
function rechazar(accion, values, error) {
	return fail(400, { accion, errors: erroresCliente(error), values });
}

/**
 * @param {unknown} error
 * @param {'crear' | 'editar'} accion
 * @param {ReturnType<typeof valoresCliente>} values
 */
function rfcDuplicado(error, accion, values) {
	if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
		return fail(400, {
			accion,
			errors: { rfc: 'Ese RFC ya está registrado' },
			values
		});
	}
	return null;
}

/** @type {import('./$types').Actions} */
export const actions = {
	crear: async ({ request }) => {
		const values = valoresCliente(await request.formData());
		const parsed = validarCliente(values);
		if (!parsed.success) return rechazar('crear', values, parsed.error);

		try {
			await prisma.cliente.create({ data: parsed.data });
		} catch (error) {
			const duplicado = rfcDuplicado(error, 'crear', values);
			if (duplicado) return duplicado;
			throw error;
		}

		return { flash: 'Cliente creado.', accion: 'crear' };
	},

	editar: async ({ request }) => {
		const values = valoresCliente(await request.formData());
		const parsed = validarCliente(values);
		if (!parsed.success) return rechazar('editar', values, parsed.error);

		if (!values.id) {
			return fail(400, {
				accion: 'editar',
				errors: { form: 'Falta el cliente a editar' },
				values
			});
		}

		const actual = await prisma.cliente.findUnique({ where: { id: values.id } });
		if (!actual?.activo) {
			return fail(400, {
				accion: 'editar',
				errors: { form: 'Solo se puede editar un cliente activo' },
				values
			});
		}

		try {
			await prisma.cliente.update({
				where: { id: values.id },
				data: parsed.data
			});
		} catch (error) {
			const duplicado = rfcDuplicado(error, 'editar', values);
			if (duplicado) return duplicado;
			throw error;
		}

		return { flash: 'Cliente actualizado.', accion: 'editar' };
	}
};
