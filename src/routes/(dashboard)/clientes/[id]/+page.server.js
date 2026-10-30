import { error, fail, redirect } from '@sveltejs/kit';
import { redondear } from '#lib/cotizacion';
import { formatearDinero } from '#lib/formato';
import { eliminarArchivoGuardado, leerArchivos, subirArchivosCliente } from '#lib/server/archivos';
import { prisma } from '#lib/server/prisma';
import {
	ESTADOS_CUENTA,
	avisoSaldoAFavor,
	avisoSaldoPendiente,
	creditoSinAplicar,
	desgloseSaldo,
	errorDesactivarConSaldo,
	repartirCreditoEnPagos,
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
			pagos: {
				orderBy: { fecha: 'desc' },
				include: {
					aplicaciones: { select: { monto: true } },
					cotizacion: { select: { id: true, numero: true } }
				}
			},
			archivos: { orderBy: { creadoEn: 'desc' } }
		}
	});

	if (!cliente) error(404, 'Cliente no encontrado');

	const saldoPendiente = saldoPendienteCliente(cliente.cotizaciones);
	const saldoAFavor = creditoSinAplicar(cliente.pagos);

	let facturado = 0;
	let cobrado = 0;

	const cotizaciones = cliente.cotizaciones.map((cotizacion) => {
		const total = monto(cotizacion.total);
		const desglose = desgloseSaldo(cotizacion);
		const pagado = monto(cotizacion.pagos.reduce((suma, pago) => suma + Number(pago.monto), 0));

		if (ESTADOS_FACTURADOS.has(cotizacion.estado)) {
			facturado += total;
			cobrado += desglose.pagado;
		}

		return {
			id: cotizacion.id,
			numero: cotizacion.numero,
			estado: cotizacion.estado,
			fecha: cotizacion.fecha.toISOString(),
			vencimiento: cotizacion.vencimiento ? cotizacion.vencimiento.toISOString() : null,
			total,
			pagado,
			saldoFactura: desglose.saldoPendiente
		};
	});

	const facturasAbiertas = cotizaciones
		.filter((cotizacion) => cotizacion.estado === 'FACTURADA' && cotizacion.saldoFactura > 0)
		.map((cotizacion) => ({
			id: cotizacion.id,
			numero: cotizacion.numero,
			saldoFactura: cotizacion.saldoFactura
		}));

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
			saldoAFavor,
			avisoSaldo: saldoPendiente > 0 ? avisoSaldoPendiente(saldoPendiente) : '',
			avisoAFavor: saldoAFavor > 0 ? avisoSaldoAFavor(saldoAFavor) : '',
			creadoEn: cliente.creadoEn.toISOString()
		},
		cotizaciones,
		facturasAbiertas,
		pagos: cliente.pagos.map((pago) => ({
			id: pago.id,
			fecha: pago.fecha.toISOString(),
			monto: monto(pago.monto),
			metodo: pago.metodo,
			referencia: pago.referencia,
			cotizacion: pago.cotizacion
				? { id: pago.cotizacion.id, numero: pago.cotizacion.numero }
				: null
		})),
		archivos: cliente.archivos.map((archivo) => ({
			id: archivo.id,
			tipo: archivo.tipo,
			nombreOriginal: archivo.nombreOriginal,
			creadoEn: archivo.creadoEn.toISOString()
		})),
		totales: {
			facturado,
			cobrado,
			pendiente: saldoPendiente,
			aFavor: saldoAFavor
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
	},

	aplicarCredito: async ({ request, params }) => {
		const formData = await request.formData();
		const cotizacionId = String(formData.get('cotizacionId') ?? '').trim();
		const montoSolicitado = redondear(Number(String(formData.get('monto') ?? '').replace(',', '.')));

		if (!cotizacionId) {
			return fail(400, {
				accion: 'aplicarCredito',
				errors: { credito: 'Elige la factura a la que aplicarás el crédito.' }
			});
		}
		if (!Number.isFinite(montoSolicitado) || montoSolicitado <= 0) {
			return fail(400, {
				accion: 'aplicarCredito',
				errors: { credito: 'Indica un monto válido mayor a cero.' }
			});
		}

		try {
			const aplicado = await prisma.$transaction(async (tx) => {
				const cotizacion = await tx.cotizacion.findFirst({
					where: { id: cotizacionId, clienteId: params.id },
					include: { aplicaciones: true }
				});
				if (!cotizacion) throw new Error('factura');
				if (cotizacion.estado !== 'FACTURADA') throw new Error('estado');

				const pendiente = desgloseSaldo(cotizacion).saldoPendiente;
				if (pendiente <= 0) throw new Error('saldada');

				const pagos = await tx.pago.findMany({
					where: { clienteId: params.id },
					include: { aplicaciones: { select: { monto: true } } },
					orderBy: { fecha: 'asc' }
				});
				const credito = creditoSinAplicar(pagos);
				if (credito <= 0) throw new Error('credito');

				const aplicar = redondear(Math.min(montoSolicitado, pendiente, credito));
				if (aplicar <= 0) throw new Error('monto');
				if (montoSolicitado - aplicar > 0.009) throw new Error('exceso');

				const partes = repartirCreditoEnPagos(pagos, aplicar);
				const totalPartes = redondear(partes.reduce((suma, parte) => suma + parte.monto, 0));
				if (totalPartes !== aplicar) throw new Error('reparto');

				for (const parte of partes) {
					await tx.aplicacionPago.create({
						data: {
							pagoId: parte.pagoId,
							cotizacionId: cotizacion.id,
							monto: parte.monto
						}
					});
				}

				return aplicar;
			});

			return {
				accion: 'aplicarCredito',
				flash: `Se aplicaron ${formatearDinero(aplicado)} del saldo a favor.`
			};
		} catch (causa) {
			const codigo = causa instanceof Error ? causa.message : '';
			const mensajes = {
				factura: 'No se encontró esa factura para este cliente.',
				estado: 'Solo se puede aplicar crédito a cotizaciones facturadas.',
				saldada: 'Esa factura ya no tiene saldo pendiente.',
				credito: 'Este cliente no tiene saldo a favor disponible.',
				monto: 'El monto a aplicar no es válido.',
				exceso: 'El monto supera el saldo pendiente de la factura o el crédito disponible.',
				reparto: 'No se pudo repartir el crédito entre los pagos disponibles.'
			};
			return fail(400, {
				accion: 'aplicarCredito',
				errors: { credito: mensajes[codigo] ?? 'No se pudo aplicar el crédito.' }
			});
		}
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
