import { error, fail, redirect } from '@sveltejs/kit';
import { prisma } from '#lib/server/prisma';

const ESTADOS_FACTURADOS = new Set(['FACTURADA', 'PAGADA']);

/** @param {import('@prisma/client').Decimal | number | string} valor */
function monto(valor) {
	return Math.round(Number(valor) * 100) / 100;
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params }) {
	const cliente = await prisma.cliente.findUnique({
		where: { id: params.id },
		include: {
			cotizaciones: {
				orderBy: { fecha: 'desc' },
				include: { pagos: true }
			}
		}
	});

	if (!cliente) error(404, 'Cliente no encontrado');

	let facturado = 0;
	let cobrado = 0;

	const cotizaciones = cliente.cotizaciones.map((cotizacion) => {
		const total = monto(cotizacion.total);
		const pagado = monto(cotizacion.pagos.reduce((suma, pago) => suma + Number(pago.monto), 0));

		if (ESTADOS_FACTURADOS.has(cotizacion.estado)) {
			facturado += total;
			cobrado += pagado;
		}

		return {
			id: cotizacion.id,
			numero: cotizacion.numero,
			estado: cotizacion.estado,
			fecha: cotizacion.fecha.toISOString(),
			vencimiento: cotizacion.vencimiento ? cotizacion.vencimiento.toISOString() : null,
			total,
			pagado
		};
	});

	facturado = monto(facturado);
	cobrado = monto(cobrado);

	return {
		cliente: {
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
		},
		cotizaciones,
		totales: {
			facturado,
			cobrado,
			pendiente: monto(Math.max(0, facturado - cobrado))
		}
	};
}

/** @type {import('./$types').Actions} */
export const actions = {
	desactivar: async ({ params }) => {
		const cliente = await prisma.cliente.findUnique({ where: { id: params.id } });
		if (!cliente) error(404, 'Cliente no encontrado');
		if (!cliente.activo) {
			return fail(400, { errors: { form: 'El cliente ya está inactivo' } });
		}

		await prisma.cliente.update({
			where: { id: params.id },
			data: { activo: false }
		});

		redirect(303, '/clientes');
	}
};
