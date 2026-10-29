import { fail } from '@sveltejs/kit';
import { Prisma } from '@prisma/client';
import { erroresCliente, validarCliente, valoresCliente } from '#lib/server/cliente';
import { leerArchivos, subirArchivosCliente } from '#lib/server/archivos';
import { prisma } from '#lib/server/prisma';
import { ESTADOS_CUENTA, avisoSaldoPendiente, saldoPendienteCliente } from '#lib/server/saldo';

/** @type {import('./$types').PageServerLoad} */
export async function load({ depends }) {
	depends('app:clientes');

	const clientes = await prisma.cliente.findMany({
		orderBy: { creadoEn: 'desc' },
		include: {
			cotizaciones: {
				where: { estado: { in: ESTADOS_CUENTA } },
				include: { aplicaciones: true }
			},
			pagos: { include: { aplicaciones: { select: { monto: true } } } }
		}
	});

	return {
		clientes: clientes.map((cliente) => {
			const saldoPendiente = saldoPendienteCliente(cliente.cotizaciones, cliente.pagos);
			return {
				id: cliente.id,
				nombre: cliente.nombre,
				empresa: cliente.empresa,
				rfc: cliente.rfc,
				correo: cliente.correo,
				telefono: cliente.telefono,
				direccion: cliente.direccion,
				notas: cliente.notas,
				activo: cliente.activo,
				saldoPendiente,
				avisoSaldo: saldoPendiente > 0 ? avisoSaldoPendiente(saldoPendiente) : '',
				creadoEn: cliente.creadoEn.toISOString()
			};
		})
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
		const formData = await request.formData();
		const values = valoresCliente(formData);
		const parsed = validarCliente(values);
		if (!parsed.success) return rechazar('crear', values, parsed.error);

		const archivos = leerArchivos(formData, 0);
		if (!archivos.ok) {
			return fail(400, {
				accion: 'crear',
				errors: { archivos: archivos.error },
				values
			});
		}

		/** @type {{ id: string }} */
		let cliente;
		try {
			cliente = await prisma.cliente.create({ data: parsed.data });
		} catch (error) {
			const duplicado = rfcDuplicado(error, 'crear', values);
			if (duplicado) return duplicado;
			throw error;
		}

		const fallos = await subirArchivosCliente(cliente.id, archivos.archivos);
		return {
			flash: fallos.length
				? `Cliente creado. No se pudo subir: ${fallos.join(', ')}.`
				: 'Cliente creado.',
			accion: 'crear',
			archivosFallidos: fallos
		};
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
