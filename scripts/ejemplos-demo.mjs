import { readFileSync } from 'node:fs';

const env = readFileSync(new URL('../.env', import.meta.url), 'utf8');
for (const line of env.split(/\r?\n/)) {
	const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
	if (!match || process.env[match[1]]) continue;
	let value = match[2].trim();
	if (
		(value.startsWith('"') && value.endsWith('"')) ||
		(value.startsWith("'") && value.endsWith("'"))
	) {
		value = value.slice(1, -1);
	}
	process.env[match[1]] = value;
}

if (process.env.DATABASE_URL) {
	const url = new URL(process.env.DATABASE_URL);
	url.searchParams.set('connection_limit', '1');
	process.env.DATABASE_URL = url.toString();
}

const { PrismaClient } = await import('@prisma/client');
const prisma = new PrismaClient();

function dinero(cantidad, precio) {
	const subtotal = Math.round(cantidad * precio * 100) / 100;
	return { cantidad, precioUnitario: precio, subtotal };
}

function totales(filas) {
	const subtotal = Math.round(filas.reduce((suma, fila) => suma + fila.subtotal, 0) * 100) / 100;
	const iva = Math.round(subtotal * 0.16 * 100) / 100;
	return { subtotal, iva, total: Math.round((subtotal + iva) * 100) / 100 };
}

function dia(diasAtras) {
	const fecha = new Date();
	fecha.setUTCHours(12, 0, 0, 0);
	fecha.setUTCDate(fecha.getUTCDate() - diasAtras);
	return fecha;
}

function mesAtras(meses) {
	const fecha = new Date();
	fecha.setUTCDate(15);
	fecha.setUTCHours(12, 0, 0, 0);
	fecha.setUTCMonth(fecha.getUTCMonth() - meses);
	return fecha;
}

const ejemplos = [
	{
		cliente: {
			nombre: 'María López',
			empresa: 'Consultoría López',
			rfc: 'DEMO010101AA1',
			correo: 'maria.lopez@example.com',
			telefono: '55 1000 1001',
			direccion: 'Av. Reforma 100, CDMX'
		},
		cotizaciones: [
			{
				estado: 'ENVIADA',
				fecha: dia(2),
				vencimiento: dia(-20),
				notas: 'Ejemplo: cotización enviada, todavía sin aprobar.',
				conceptos: [
					{ descripcion: 'Declaración mensual', ...dinero(1, 8000) },
					{ descripcion: 'Asesoría fiscal', ...dinero(2, 1000) }
				],
				pagos: [],
				historial: [{ estadoNuevo: 'ENVIADA', nota: 'Ejemplo de demostración' }]
			},
			{
				estado: 'PAGADA',
				fecha: dia(5),
				vencimiento: dia(-10),
				notas: 'Ejemplo: cotización ya pagada.',
				conceptos: [{ descripcion: 'Nómina del mes', ...dinero(1, 5000) }],
				pagos: [{ monto: 5800, fecha: dia(1), metodo: 'EFECTIVO', referencia: 'REC-100' }],
				historial: [{ estadoNuevo: 'PAGADA', nota: 'Ejemplo de demostración' }]
			}
		]
	},
	{
		cliente: {
			nombre: 'Carlos Ruiz',
			empresa: 'Taller Ruiz',
			rfc: 'DEMO010101BB2',
			correo: 'carlos.ruiz@example.com',
			telefono: '33 2000 2002',
			direccion: 'Av. Patria 220, Guadalajara'
		},
		cotizaciones: [
			{
				estado: 'APROBADA',
				fecha: dia(20),
				vencimiento: dia(-10),
				notas: 'Ejemplo: aprobada con un abono. Debe salir en amarillo en cobranza.',
				conceptos: [{ descripcion: 'Contabilidad mensual', ...dinero(1, 20000) }],
				pagos: [{ monto: 10000, fecha: dia(1), metodo: 'TRANSFERENCIA', referencia: 'SPEI-200' }],
				historial: [{ estadoNuevo: 'APROBADA', nota: 'Ejemplo de demostración' }]
			},
			{
				estado: 'BORRADOR',
				fecha: dia(0),
				vencimiento: null,
				notas: 'Ejemplo: borrador, todavía no se envía.',
				conceptos: [{ descripcion: 'Revisión de estados financieros', ...dinero(1, 3000) }],
				pagos: [],
				historial: [{ estadoNuevo: 'BORRADOR', nota: 'Ejemplo de demostración' }]
			}
		]
	},
	{
		cliente: {
			nombre: 'Ana García',
			empresa: 'García y Asociados',
			rfc: 'DEMO010101CC3',
			correo: 'ana.garcia@example.com',
			telefono: '81 3000 3003',
			direccion: 'Calzada del Valle 50, Monterrey'
		},
		cotizaciones: [
			{
				estado: 'FACTURADA',
				fecha: dia(40),
				vencimiento: dia(10),
				notas: 'Ejemplo: facturada y vencida. Debe salir en rojo en cobranza.',
				conceptos: [{ descripcion: 'Auditoría anual', ...dinero(1, 15000) }],
				pagos: [],
				historial: [{ estadoNuevo: 'FACTURADA', nota: 'Ejemplo de demostración' }]
			},
			{
				estado: 'PAGADA',
				fecha: mesAtras(3),
				vencimiento: mesAtras(2),
				notas: 'Ejemplo: pago de hace tres meses, para la gráfica del dashboard.',
				conceptos: [{ descripcion: 'Regularización fiscal', ...dinero(1, 8000) }],
				pagos: [{ monto: 9280, fecha: mesAtras(3), metodo: 'CHEQUE', referencia: 'CHQ-300' }],
				historial: [{ estadoNuevo: 'PAGADA', nota: 'Ejemplo de demostración' }]
			}
		]
	},
	{
		cliente: {
			nombre: 'Luis Mendoza',
			empresa: 'Mendoza Logistics',
			rfc: 'DEMO010101DD4',
			correo: 'luis.mendoza@example.com',
			telefono: '55 4000 4004',
			direccion: 'Insurgentes Sur 800, CDMX'
		},
		cotizaciones: [
			{
				estado: 'FACTURADA',
				fecha: dia(10),
				vencimiento: dia(-15),
				notas: 'Ejemplo: facturada reciente, sin abono.',
				conceptos: [{ descripcion: 'Dictamen mensual', ...dinero(1, 6000) }],
				pagos: [],
				historial: [{ estadoNuevo: 'FACTURADA', nota: 'Ejemplo de demostración' }]
			}
		]
	}
];

try {
	const rfcs = ejemplos.map((item) => item.cliente.rfc);
	const existentes = await prisma.cliente.findMany({
		where: { rfc: { in: rfcs } },
		select: { rfc: true }
	});
	if (existentes.length > 0) {
		console.log('Ya existen los ejemplos:', existentes.map((item) => item.rfc).join(', '));
		process.exit(0);
	}

	const ultimo = await prisma.cotizacion.findMany({
		where: { numero: { startsWith: `COT-${new Date().getFullYear()}-` } },
		select: { numero: true }
	});
	let consecutivo = 0;
	const prefijo = `COT-${new Date().getFullYear()}-`;
	for (const item of ultimo) {
		const numero = Number(item.numero.slice(prefijo.length));
		if (Number.isFinite(numero) && numero > consecutivo) consecutivo = numero;
	}

	await prisma.$transaction(async (tx) => {
		for (const ejemplo of ejemplos) {
			const cliente = await tx.cliente.create({ data: ejemplo.cliente });
			for (const cotizacion of ejemplo.cotizaciones) {
				consecutivo += 1;
				const numero = `${prefijo}${String(consecutivo).padStart(3, '0')}`;
				const montos = totales(cotizacion.conceptos);
				const creada = await tx.cotizacion.create({
					data: {
						numero,
						clienteId: cliente.id,
						estado: cotizacion.estado,
						fecha: cotizacion.fecha,
						vencimiento: cotizacion.vencimiento,
						notas: cotizacion.notas,
						creadoEn: cotizacion.fecha,
						...montos,
						conceptos: { create: cotizacion.conceptos },
						pagos: { create: cotizacion.pagos },
						historial: { create: cotizacion.historial }
					}
				});
				console.log(`${numero} ${cotizacion.estado} ${cliente.nombre} total ${montos.total}`);
				void creada;
			}
		}
	});
} finally {
	await prisma.$disconnect();
}
