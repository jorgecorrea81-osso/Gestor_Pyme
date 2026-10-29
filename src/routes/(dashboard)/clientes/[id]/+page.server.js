import { error, fail, redirect } from '@sveltejs/kit';
import { prisma } from '#lib/server/prisma';
import {
	ESTADOS_CUENTA,
	avisoSaldoPendiente,
	desgloseSaldo,
	errorDesactivarConSaldo,
	saldoPendienteCliente
} from '#lib/server/saldo';

const ESTADOS_FACTURADOS = new Set(['FACTURADA']);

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
				include: { pagos: true, aplicaciones: true }
			}
		}
	});

	if (!cliente) error(404, 'Cliente no encontrado');

	const saldoPendiente = saldoPendienteCliente(cliente.cotizaciones);

	let facturado = 0;
	let cobrado = 0;

	const cotizaciones = cliente.cotizaciones.map((cotizacion) => {
		const total = monto(cotizacion.total);
		const cobradoEnFactura = desgloseSaldo(cotizacion).pagado;
		const pagado = monto(cotizacion.pagos.reduce((suma, pago) => suma + Number(pago.monto), 0));

		if (ESTADOS_FACTURADOS.has(cotizacion.estado)) {
			facturado += total;
			cobrado += cobradoEnFactura;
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
			saldoPendiente,
			avisoSaldo: saldoPendiente > 0 ? avisoSaldoPendiente(saldoPendiente) : '',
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
		const resultado = await prisma.$transaction(async (tx) => {
			const cliente = await tx.cliente.findUnique({
				where: { id: params.id },
				include: {
					cotizaciones: {
						where: { estado: { in: ESTADOS_CUENTA } },
						include: { aplicaciones: true }
					}
				}
			});
			if (!cliente) return { tipo: 'missing' };
			if (!cliente.activo) return { tipo: 'inactivo' };

			const saldo = saldoPendienteCliente(cliente.cotizaciones);
			if (saldo > 0) return { tipo: 'saldo', saldo };

			await tx.cliente.update({
				where: { id: params.id },
				data: { activo: false }
			});
			return { tipo: 'ok' };
		});

		if (resultado.tipo === 'missing') error(404, 'Cliente no encontrado');
		if (resultado.tipo === 'inactivo') {
			return fail(400, { accion: 'desactivar', errors: { form: 'El cliente ya está inactivo' } });
		}
		if (resultado.tipo === 'saldo') {
			return fail(400, {
				accion: 'desactivar',
				errors: { form: errorDesactivarConSaldo(resultado.saldo) }
			});
		}

		redirect(303, '/clientes');
	},

	reactivar: async ({ params }) => {
		const cliente = await prisma.cliente.findUnique({ where: { id: params.id } });
		if (!cliente) error(404, 'Cliente no encontrado');
		if (cliente.activo) {
			return fail(400, { accion: 'reactivar', errors: { form: 'El cliente ya está activo' } });
		}

		await prisma.cliente.update({
			where: { id: params.id },
			data: { activo: true }
		});

		redirect(303, '/clientes');
	}
};
