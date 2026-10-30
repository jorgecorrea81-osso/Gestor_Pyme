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

function cotizacion({ estado, fecha, vencimiento = null, notas, conceptos, pagos = [] }) {
	return {
		estado,
		fecha,
		vencimiento,
		notas,
		conceptos,
		pagos,
		historial: [{ estadoNuevo: estado, nota: 'Ejemplo de demostración' }]
	};
}

function pagada(fecha, pagoFecha, metodo, referencia, conceptos, notas) {
	const { total } = totales(conceptos);
	return cotizacion({
		estado: 'PAGADA',
		fecha,
		vencimiento: pagoFecha,
		notas,
		conceptos,
		pagos: [{ monto: total, fecha: pagoFecha, metodo, referencia }]
	});
}

const ejemplos = [
	{
		cliente: {
			nombre: 'Pedro Sánchez',
			rfc: 'DEMO850315EE5',
			correo: 'pedro.sanchez@example.com',
			telefono: '55 5100 2001',
			direccion: 'Calle Durango 18, Roma Norte, CDMX',
			notas: 'Persona física. Declaración anual y asesoría mensual.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(35),
				vencimiento: dia(5),
				notas: 'Facturada hace 35 días, sin abono. Sale en rojo en cobranza.',
				conceptos: [{ descripcion: 'Declaración anual de persona física', ...dinero(1, 10000) }]
			}),
			cotizacion({
				estado: 'ENVIADA',
				fecha: dia(3),
				vencimiento: dia(-25),
				notas: 'Propuesta enviada, pendiente de respuesta.',
				conceptos: [{ descripcion: 'Asesoría fiscal de octubre', ...dinero(1, 4000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Laura Hernández',
			empresa: 'Estudio Hernández',
			rfc: 'DEMO910628FF6',
			correo: 'laura.hernandez@example.com',
			telefono: '33 5100 2002',
			direccion: 'Av. México 440, Guadalajara',
			notas: 'Persona física con actividad empresarial.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(18),
				vencimiento: dia(-12),
				notas: 'Aprobada con abono. Sale en amarillo en cobranza.',
				conceptos: [
					{ descripcion: 'Contabilidad mensual', ...dinero(3, 4000) },
					{ descripcion: 'Revisión de nómina', ...dinero(1, 3000) }
				],
				pagos: [{ monto: 5000, fecha: dia(2), metodo: 'TRANSFERENCIA', referencia: 'SPEI-210' }]
			}),
			cotizacion({
				estado: 'BORRADOR',
				fecha: dia(0),
				notas: 'Borrador de regularización, todavía no se envía.',
				conceptos: [{ descripcion: 'Regularización de IVA', ...dinero(1, 2000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Roberto Díaz',
			rfc: 'DEMO780214GG7',
			correo: 'roberto.diaz@example.com',
			telefono: '81 5100 2003',
			direccion: 'Calle Hidalgo 90, Monterrey',
			notas: 'Persona física. Arrendamiento de dos locales.'
		},
		cotizaciones: [
			pagada(
				dia(8),
				dia(2),
				'EFECTIVO',
				'REC-220',
				[{ descripcion: 'Cálculo de arrendamiento', ...dinero(1, 6000) }],
				'Pagada en efectivo este mes.'
			),
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(45),
				vencimiento: dia(15),
				notas: 'Facturada hace 45 días, sin pago. Sale en rojo en cobranza.',
				conceptos: [{ descripcion: 'Dictamen de arrendamiento', ...dinero(1, 8000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Sofía Ramírez',
			empresa: 'Consultorio Ramírez',
			rfc: 'DEMO950903HH8',
			correo: 'sofia.ramirez@example.com',
			telefono: '222 510 2004',
			direccion: 'Av. Juárez 15, Puebla',
			notas: 'Persona física. Servicios profesionales de salud.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(8),
				vencimiento: dia(-20),
				notas: 'Aprobada hace 8 días, sin abono. En cobranza sin color de alerta.',
				conceptos: [{ descripcion: 'Contabilidad del consultorio', ...dinero(1, 12000) }]
			}),
			cotizacion({
				estado: 'ENVIADA',
				fecha: dia(1),
				vencimiento: dia(-30),
				notas: 'Cotización de cierre anual enviada ayer.',
				conceptos: [{ descripcion: 'Cierre anual', ...dinero(1, 3000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Javier Torres',
			rfc: 'DEMO880122II9',
			correo: 'javier.torres@example.com',
			telefono: '442 510 2005',
			direccion: 'Blvd. Bernardo Quintana 200, Querétaro',
			notas: 'Persona física. Honorarios profesionales.'
		},
		cotizaciones: [
			pagada(
				mesAtras(2),
				mesAtras(2),
				'CHEQUE',
				'CHQ-230',
				[{ descripcion: 'Declaraciones de agosto', ...dinero(1, 10000) }],
				'Pagada en agosto, para la gráfica del dashboard.'
			),
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(22),
				vencimiento: dia(-8),
				notas: 'Facturada con abono parcial. Sale en amarillo en cobranza.',
				conceptos: [{ descripcion: 'Nómina de octubre', ...dinero(1, 5000) }],
				pagos: [{ monto: 2000, fecha: dia(4), metodo: 'TRANSFERENCIA', referencia: 'SPEI-231' }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Patricia Morales',
			rfc: 'DEMO920511JJ0',
			correo: 'patricia.morales@example.com',
			telefono: '55 5100 2006',
			direccion: 'Av. Universidad 1200, Coyoacán, CDMX',
			notas: 'Persona física. Actividad empresarial de comercio.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'ENVIADA',
				fecha: dia(6),
				vencimiento: dia(-20),
				notas: 'Propuesta de contabilidad mensual enviada.',
				conceptos: [{ descripcion: 'Contabilidad mensual, trimestre', ...dinero(1, 20000) }]
			}),
			cotizacion({
				estado: 'BORRADOR',
				fecha: dia(1),
				notas: 'Borrador de opinión de cumplimiento.',
				conceptos: [{ descripcion: 'Opinión de cumplimiento', ...dinero(1, 1000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Diego Vargas',
			empresa: 'Taller Vargas',
			rfc: 'DEMO870730KK1',
			correo: 'diego.vargas@example.com',
			telefono: '33 5100 2007',
			direccion: 'Calle Libertad 77, Zapopan',
			notas: 'Persona física. Taller mecánico.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(12),
				vencimiento: dia(-18),
				notas: 'Facturada hace 12 días, sin abono.',
				conceptos: [{ descripcion: 'Contabilidad del taller', ...dinero(1, 7000) }]
			}),
			pagada(
				mesAtras(1),
				mesAtras(1),
				'TARJETA',
				'TDC-240',
				[{ descripcion: 'Declaración de septiembre', ...dinero(1, 4000) }],
				'Pagada en septiembre, para la gráfica del dashboard.'
			)
		]
	},
	{
		cliente: {
			nombre: 'Elena Castillo',
			rfc: 'DEMO931204LL2',
			correo: 'elena.castillo@example.com',
			telefono: '81 5100 2008',
			direccion: 'Av. Vasconcelos 500, San Pedro, N.L.',
			notas: 'Persona física. Ingresos por plataformas digitales.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(28),
				vencimiento: dia(-2),
				notas: 'Aprobada con abono. Sale en amarillo en cobranza.',
				conceptos: [{ descripcion: 'Regularización de plataformas', ...dinero(1, 24000) }],
				pagos: [{ monto: 10000, fecha: dia(3), metodo: 'TRANSFERENCIA', referencia: 'SPEI-250' }]
			}),
			cotizacion({
				estado: 'RECHAZADA',
				fecha: dia(15),
				vencimiento: dia(1),
				notas: 'El cliente rechazó esta propuesta.',
				conceptos: [{ descripcion: 'Auditoría express', ...dinero(1, 3000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Comercial del Norte SA de CV',
			empresa: 'Comercial del Norte',
			rfc: 'DEM010315MM3',
			correo: 'facturacion.norte@example.com',
			telefono: '81 6100 3001',
			direccion: 'Av. Gonzalitos 600, Monterrey',
			notas: 'Persona moral. Contacto: Ricardo Núñez, administración.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(50),
				vencimiento: dia(20),
				notas: 'Factura vencida hace 50 días, sin pago. Sale en rojo en cobranza.',
				conceptos: [{ descripcion: 'Auditoría de estados financieros', ...dinero(1, 40000) }]
			}),
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(5),
				vencimiento: dia(-25),
				notas: 'Servicio mensual aprobado, todavía al corriente.',
				conceptos: [{ descripcion: 'Contabilidad de octubre', ...dinero(1, 10000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Panadería La Espiga SA de CV',
			empresa: 'Panadería La Espiga',
			rfc: 'DEM150812NN4',
			correo: 'admin.espiga@example.com',
			telefono: '55 6100 3002',
			direccion: 'Calle Regina 40, Centro, CDMX',
			notas: 'Persona moral. Contacto: Lucía Peña, gerencia.'
		},
		cotizaciones: [
			pagada(
				dia(3),
				dia(1),
				'TRANSFERENCIA',
				'SPEI-260',
				[{ descripcion: 'Nómina de sucursales', ...dinero(1, 8000) }],
				'Pagada por transferencia este mes.'
			),
			cotizacion({
				estado: 'ENVIADA',
				fecha: dia(4),
				vencimiento: dia(-20),
				notas: 'Propuesta de declaración mensual enviada.',
				conceptos: [{ descripcion: 'Declaración mensual', ...dinero(2, 2500) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Transportes del Bajío SA de CV',
			empresa: 'Transportes del Bajío',
			rfc: 'DEM080220OO5',
			correo: 'cxc.bajio@example.com',
			telefono: '477 610 3003',
			direccion: 'Blvd. Adolfo López Mateos 1100, León',
			notas: 'Persona moral. Contacto: Héctor Salinas, tesorería.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(25),
				vencimiento: dia(-5),
				notas: 'Aprobada con abono. Sale en amarillo en cobranza.',
				conceptos: [{ descripcion: 'Contabilidad de flotilla', ...dinero(1, 30000) }],
				pagos: [{ monto: 15000, fecha: dia(6), metodo: 'TRANSFERENCIA', referencia: 'SPEI-270' }]
			}),
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(60),
				vencimiento: dia(30),
				notas: 'Factura de hace 60 días, sin pago. Sale en rojo en cobranza.',
				conceptos: [{ descripcion: 'Dictamen de operadores', ...dinero(1, 10000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Clínica Santa Fe SA de CV',
			empresa: 'Clínica Santa Fe',
			rfc: 'DEM120704PP6',
			correo: 'finanzas.santafe@example.com',
			telefono: '55 6100 3004',
			direccion: 'Av. Vasco de Quiroga 400, Santa Fe, CDMX',
			notas: 'Persona moral. Contacto: Adriana Cruz, dirección financiera.'
		},
		cotizaciones: [
			pagada(
				mesAtras(4),
				mesAtras(4),
				'TRANSFERENCIA',
				'SPEI-280',
				[{ descripcion: 'Cierre semestral', ...dinero(1, 20000) }],
				'Pagada en junio, para la gráfica del dashboard.'
			),
			cotizacion({
				estado: 'BORRADOR',
				fecha: dia(0),
				notas: 'Borrador del servicio de noviembre.',
				conceptos: [{ descripcion: 'Contabilidad de noviembre', ...dinero(1, 6000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Constructora Altamira SA de CV',
			empresa: 'Constructora Altamira',
			rfc: 'DEM050918QQ7',
			correo: 'pagos.altamira@example.com',
			telefono: '444 610 3005',
			direccion: 'Av. Himno Nacional 800, San Luis Potosí',
			notas: 'Persona moral. Contacto: Miguel Andrade, contraloría.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(16),
				vencimiento: dia(-10),
				notas: 'Facturada con anticipo. Sale en amarillo en cobranza.',
				conceptos: [{ descripcion: 'Contabilidad de obra', ...dinero(1, 50000) }],
				pagos: [{ monto: 20000, fecha: dia(2), metodo: 'TRANSFERENCIA', referencia: 'SPEI-290' }]
			}),
			cotizacion({
				estado: 'ENVIADA',
				fecha: dia(2),
				vencimiento: dia(-28),
				notas: 'Propuesta de dictamen enviada.',
				conceptos: [{ descripcion: 'Dictamen fiscal', ...dinero(1, 10000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Distribuidora Sol SA de CV',
			empresa: 'Distribuidora Sol',
			rfc: 'DEM180601RR8',
			correo: 'contabilidad.sol@example.com',
			telefono: '33 6100 3006',
			direccion: 'Calz. Lázaro Cárdenas 3000, Guadalajara',
			notas: 'Persona moral. Contacto: Nora Jiménez, contabilidad.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(9),
				vencimiento: dia(-21),
				notas: 'Aprobada hace 9 días, sin abono.',
				conceptos: [{ descripcion: 'Declaraciones mensuales', ...dinero(1, 12000) }]
			}),
			pagada(
				dia(6),
				dia(1),
				'EFECTIVO',
				'REC-300',
				[{ descripcion: 'Alta patronal', ...dinero(1, 3000) }],
				'Pagada en efectivo este mes.'
			)
		]
	},
	{
		cliente: {
			nombre: 'Café Origen SA de CV',
			empresa: 'Café Origen',
			rfc: 'DEM210309SS9',
			correo: 'admin.origen@example.com',
			telefono: '951 610 3007',
			direccion: 'Calle Macedonio Alcalá 210, Oaxaca',
			notas: 'Persona moral. Contacto: Pablo Ruiz, administración.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'FACTURADA',
				fecha: dia(33),
				vencimiento: dia(3),
				notas: 'Facturada con abono menor. Sale en rojo en cobranza.',
				conceptos: [{ descripcion: 'Contabilidad de sucursales', ...dinero(1, 15000) }],
				pagos: [{ monto: 4000, fecha: dia(10), metodo: 'TARJETA', referencia: 'TDC-310' }]
			}),
			cotizacion({
				estado: 'RECHAZADA',
				fecha: dia(7),
				vencimiento: dia(0),
				notas: 'Rechazaron la auditoría interna.',
				conceptos: [{ descripcion: 'Auditoría interna', ...dinero(1, 2000) }]
			})
		]
	},
	{
		cliente: {
			nombre: 'Tecnología Andina SA de CV',
			empresa: 'Tecnología Andina',
			rfc: 'DEM160425TT0',
			correo: 'finanzas.andina@example.com',
			telefono: '55 6100 3008',
			direccion: 'Av. Insurgentes Sur 1600, CDMX',
			notas: 'Persona moral. Contacto: Daniela Ortiz, finanzas.'
		},
		cotizaciones: [
			cotizacion({
				estado: 'ENVIADA',
				fecha: dia(1),
				vencimiento: dia(-30),
				notas: 'Propuesta anual enviada, todavía sin aprobar.',
				conceptos: [{ descripcion: 'Outsourcing contable anual', ...dinero(1, 35000) }]
			}),
			pagada(
				mesAtras(5),
				mesAtras(5),
				'TRANSFERENCIA',
				'SPEI-320',
				[{ descripcion: 'Regularización de mayo', ...dinero(1, 7000) }],
				'Pagada en mayo, para la gráfica del dashboard.'
			),
			cotizacion({
				estado: 'APROBADA',
				fecha: dia(42),
				vencimiento: dia(12),
				notas: 'Aprobada hace 42 días, sin abono. Sale en rojo en cobranza.',
				conceptos: [{ descripcion: 'Revisión de retenciones', ...dinero(1, 8000) }]
			})
		]
	}
];

try {
	const rfcs = ejemplos.map((item) => item.cliente.rfc);
	const existentes = await prisma.cliente.findMany({
		where: { rfc: { in: rfcs } },
		select: { rfc: true }
	});
	const ya = new Set(existentes.map((item) => item.rfc));
	const pendientes = ejemplos.filter((item) => !ya.has(item.cliente.rfc));
	if (pendientes.length === 0) {
		console.log('Los 16 clientes de este lote ya estaban cargados.');
		process.exit(0);
	}

	const anio = new Date().getFullYear();
	const prefijo = `COT-${anio}-`;
	const ultimo = await prisma.cotizacion.findMany({
		where: { numero: { startsWith: prefijo } },
		select: { numero: true }
	});
	let consecutivo = 0;
	for (const item of ultimo) {
		const numero = Number(item.numero.slice(prefijo.length));
		if (Number.isFinite(numero) && numero > consecutivo) consecutivo = numero;
	}

	for (const ejemplo of pendientes) {
		await prisma.$transaction(
			async (tx) => {
				const cliente = await tx.cliente.create({ data: ejemplo.cliente });
				for (const cot of ejemplo.cotizaciones) {
					consecutivo += 1;
					const numero = `${prefijo}${String(consecutivo).padStart(3, '0')}`;
					const montos = totales(cot.conceptos);
					await tx.cotizacion.create({
						data: {
							numero,
							clienteId: cliente.id,
							estado: cot.estado,
							fecha: cot.fecha,
							vencimiento: cot.vencimiento,
							notas: cot.notas,
							creadoEn: cot.fecha,
							...montos,
							conceptos: { create: cot.conceptos },
							pagos: { create: cot.pagos },
							historial: { create: cot.historial }
						}
					});
					console.log(`${numero} ${cot.estado} ${cliente.nombre} total ${montos.total}`);
				}
			},
			{ maxWait: 15000, timeout: 20000 }
		);
	}
} finally {
	await prisma.$disconnect();
}
