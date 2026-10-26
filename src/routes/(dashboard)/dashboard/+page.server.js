import { redondear } from '#lib/cotizacion';
import { prisma } from '#lib/server/prisma';

const ESTADOS = ['BORRADOR', 'ENVIADA', 'APROBADA', 'RECHAZADA', 'FACTURADA', 'PAGADA'];

/** @param {Date} fecha */
function claveMes(fecha) {
	return `${fecha.getFullYear()}-${fecha.getMonth()}`;
}

/** @type {import('./$types').PageServerLoad} */
export async function load() {
	const ahora = new Date();
	const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
	const inicioGrafica = new Date(ahora.getFullYear(), ahora.getMonth() - 5, 1);

	const [cotizacionesMes, pagosMes, cotsPendientes, cotsActivas, grupos, pagosGrafica, ultimas] =
		await Promise.all([
			prisma.cotizacion.findMany({
				where: { estado: { not: 'BORRADOR' }, creadoEn: { gte: inicioMes } }
			}),
			prisma.pago.findMany({ where: { fecha: { gte: inicioMes } } }),
			prisma.cotizacion.findMany({
				where: { estado: { in: ['APROBADA', 'FACTURADA'] } },
				include: { pagos: true, cliente: true }
			}),
			prisma.cotizacion.count({
				where: { estado: { in: ['ENVIADA', 'APROBADA', 'FACTURADA'] } }
			}),
			prisma.cotizacion.groupBy({
				by: ['estado'],
				_count: { _all: true }
			}),
			prisma.pago.findMany({
				where: { fecha: { gte: inicioGrafica } },
				select: { monto: true, fecha: true }
			}),
			prisma.cotizacion.findMany({
				take: 5,
				orderBy: { creadoEn: 'desc' },
				include: { cliente: { select: { id: true, nombre: true, empresa: true } } }
			})
		]);

	const totalFacturado = redondear(cotizacionesMes.reduce((suma, cotizacion) => suma + Number(cotizacion.total), 0));
	const totalCobrado = redondear(pagosMes.reduce((suma, pago) => suma + Number(pago.monto), 0));
	const carteraPendiente = redondear(
		cotsPendientes.reduce((suma, cotizacion) => {
			const pagado = cotizacion.pagos.reduce((parcial, pago) => parcial + Number(pago.monto), 0);
			return suma + (Number(cotizacion.total) - pagado);
		}, 0)
	);

	/** @type {{ etiqueta: string, total: number, clave: string }[]} */
	const ingresosPorMes = [];
	for (let desplazamiento = 5; desplazamiento >= 0; desplazamiento -= 1) {
		const fecha = new Date(ahora.getFullYear(), ahora.getMonth() - desplazamiento, 1);
		ingresosPorMes.push({
			clave: claveMes(fecha),
			etiqueta: fecha.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }),
			total: 0
		});
	}
	for (const pago of pagosGrafica) {
		const mes = ingresosPorMes.find((item) => item.clave === claveMes(pago.fecha));
		if (mes) mes.total = redondear(mes.total + Number(pago.monto));
	}

	const conteo = new Map(grupos.map((grupo) => [grupo.estado, grupo._count._all]));
	const cotsPorEstado = ESTADOS.map((estado) => ({
		estado,
		total: conteo.get(estado) ?? 0
	}));

	/** @type {Map<string, { id: string, nombre: string, empresa: string | null, pendiente: number }>} */
	const pendientes = new Map();
	for (const cotizacion of cotsPendientes) {
		const pagado = cotizacion.pagos.reduce((parcial, pago) => parcial + Number(pago.monto), 0);
		const pendiente = redondear(Number(cotizacion.total) - pagado);
		if (pendiente <= 0) continue;
		const actual = pendientes.get(cotizacion.clienteId) ?? {
			id: cotizacion.cliente.id,
			nombre: cotizacion.cliente.nombre,
			empresa: cotizacion.cliente.empresa,
			pendiente: 0
		};
		actual.pendiente = redondear(actual.pendiente + pendiente);
		pendientes.set(cotizacion.clienteId, actual);
	}
	const topClientes = [...pendientes.values()].sort((a, b) => b.pendiente - a.pendiente).slice(0, 3);

	return {
		totalFacturado,
		totalCobrado,
		carteraPendiente,
		cotsActivas,
		ingresosPorMes: ingresosPorMes.map(({ etiqueta, total }) => ({ etiqueta, total })),
		cotsPorEstado,
		ultimasCots: ultimas.map((cotizacion) => ({
			id: cotizacion.id,
			numero: cotizacion.numero,
			estado: cotizacion.estado,
			total: redondear(cotizacion.total),
			fecha: cotizacion.fecha.toISOString(),
			cliente: cotizacion.cliente
		})),
		topClientes
	};
}
