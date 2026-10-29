import { error, fail, redirect } from '@sveltejs/kit';
import { eliminarArchivoGuardado, leerArchivos, subirArchivosCliente } from '#lib/server/archivos';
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
			},
			pagos: { include: { aplicaciones: { select: { monto: true } } } },
			archivos: { orderBy: { creadoEn: 'desc' } }
		}
	});

	if (!cliente) error(404, 'Cliente no encontrado');

	const saldoPendiente = saldoPendienteCliente(cliente.cotizaciones, cliente.pagos);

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
		archivos: cliente.archivos.map((archivo) => ({
			id: archivo.id,
			tipo: archivo.tipo,
			nombreOriginal: archivo.nombreOriginal,
			creadoEn: archivo.creadoEn.toISOString()
		})),
		totales: {
			facturado,
			cobrado,
			pendiente: saldoPendiente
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
					},
					pagos: { include: { aplicaciones: { select: { monto: true } } } }
				}
			});
			if (!cliente) return { tipo: 'missing' };
			if (!cliente.activo) return { tipo: 'inactivo' };

			const saldo = saldoPendienteCliente(cliente.cotizaciones, cliente.pagos);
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
	},

	agregarArchivos: async ({ request, params }) => {
		const cliente = await prisma.cliente.findUnique({
			where: { id: params.id },
			include: { _count: { select: { archivos: true } } }
		});
		if (!cliente) error(404, 'Cliente no encontrado');

		const formData = await request.formData();
		const archivos = leerArchivos(formData, cliente._count.archivos);
		if (!archivos.ok) {
			return fail(400, { accion: 'agregarArchivos', errors: { archivos: archivos.error } });
		}
		if (archivos.archivos.length === 0) {
			return fail(400, { accion: 'agregarArchivos', errors: { archivos: 'Selecciona al menos un archivo.' } });
		}

		const fallos = await subirArchivosCliente(cliente.id, archivos.archivos);
		return {
			accion: 'agregarArchivos',
			archivosFallidos: fallos,
			flash: fallos.length ? `No se pudo subir: ${fallos.join(', ')}.` : 'Documentos guardados.'
		};
	},

	eliminarArchivo: async ({ request, params }) => {
		const archivoId = String((await request.formData()).get('archivoId') ?? '');
		const archivo = await prisma.archivoCliente.findFirst({
			where: { id: archivoId, clienteId: params.id }
		});
		if (!archivo) {
			return fail(400, { accion: 'eliminarArchivo', errors: { archivos: 'No se encontró el documento.' } });
		}

		try {
			await eliminarArchivoGuardado(archivo);
		} catch (error) {
			console.error('[archivos] No se pudo eliminar', error instanceof Error ? error.message : 'error');
			return fail(400, {
				accion: 'eliminarArchivo',
				errors: { archivos: 'No se pudo eliminar el documento.' }
			});
		}

		return { accion: 'eliminarArchivo', flash: 'Documento eliminado.' };
	}
};
