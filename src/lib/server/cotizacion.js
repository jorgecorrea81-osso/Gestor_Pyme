import { z } from 'zod';
import { clerkClient } from 'svelte-clerk/server';
import { calcularTotales, redondear } from '#lib/cotizacion';

const fecha = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida');

const numeroPositivo = (mensaje) =>
	z.preprocess((valor) => {
		if (typeof valor === 'number') return valor;
		const texto = String(valor ?? '')
			.trim()
			.replace(',', '.');
		if (!texto) return undefined;
		return Number(texto);
	}, z.number({ required_error: mensaje, invalid_type_error: mensaje }).positive(mensaje));

const precioValido = z.preprocess((valor) => {
	if (typeof valor === 'number') return valor;
	const texto = String(valor ?? '')
		.trim()
		.replace(',', '.');
	if (!texto) return undefined;
	return Number(texto);
}, z.number({ required_error: 'El precio no es válido', invalid_type_error: 'El precio no es válido' }).min(0, 'El precio no puede ser negativo'));

const conceptoSchema = z.object({
	descripcion: z.string().trim().min(1, 'La descripción es obligatoria'),
	cantidad: numeroPositivo('La cantidad debe ser mayor a 0'),
	precio: precioValido
});

const guardarSchema = z.object({
	clienteId: z.string().trim().min(1, 'Selecciona un cliente'),
	fecha,
	vencimiento: z
		.string()
		.trim()
		.refine((valor) => valor === '' || /^\d{4}-\d{2}-\d{2}$/.test(valor), 'El vencimiento no es válido'),
	intencion: z.enum(['borrador', 'enviar'], { message: 'Indica si se guarda o se envía' }),
	conceptos: z.array(conceptoSchema).min(1, 'Agrega al menos un concepto')
});

const estados = ['BORRADOR', 'ENVIADA', 'APROBADA', 'RECHAZADA', 'FACTURADA'];

export const estadoSchema = z.enum(estados, { message: 'Estado no válido' });

export const pagoSchema = z.object({
	monto: numeroPositivo('El monto debe ser mayor a 0'),
	fecha,
	metodo: z.enum(['TRANSFERENCIA', 'EFECTIVO', 'CHEQUE', 'TARJETA'], {
		message: 'Selecciona un método de pago'
	}),
	referencia: z.string().trim().transform((valor) => (valor ? valor : null))
});

/** @param {FormData} formData */
export function valoresGuardar(formData) {
	const descripciones = formData.getAll('descripcion').map(String);
	const cantidades = formData.getAll('cantidad').map(String);
	const precios = formData.getAll('precio').map(String);
	const totalFilas = Math.max(descripciones.length, cantidades.length, precios.length);
	/** @type {{ descripcion: string, cantidad: string, precio: string }[]} */
	const conceptos = [];

	for (let indice = 0; indice < totalFilas; indice += 1) {
		conceptos.push({
			descripcion: descripciones[indice] ?? '',
			cantidad: cantidades[indice] ?? '',
			precio: precios[indice] ?? ''
		});
	}

	return {
		clienteId: String(formData.get('clienteId') ?? ''),
		fecha: String(formData.get('fecha') ?? ''),
		vencimiento: String(formData.get('vencimiento') ?? ''),
		intencion: String(formData.get('intencion') ?? ''),
		conceptos
	};
}

/** @param {ReturnType<typeof valoresGuardar>} valores */
export function validarGuardar(valores) {
	return guardarSchema.safeParse(valores);
}

/** @param {z.ZodError} error */
export function erroresZod(error) {
	/** @type {Record<string, string>} */
	const errores = {};
	for (const issue of error.issues) {
		const campo = issue.path.join('.') || 'form';
		if (!errores[campo]) errores[campo] = issue.message;
	}
	return errores;
}

/**
 * @param {import('@prisma/client').Prisma.TransactionClient | import('@prisma/client').PrismaClient} db
 * @param {number} year
 */
export async function siguienteNumero(db, year) {
	const prefijo = `COT-${year}-`;
	const existentes = await db.cotizacion.findMany({
		where: { numero: { startsWith: prefijo } },
		select: { numero: true }
	});

	let maximo = 0;
	for (const item of existentes) {
		const consecutivo = Number(item.numero.slice(prefijo.length));
		if (Number.isFinite(consecutivo) && consecutivo > maximo) maximo = consecutivo;
	}

	return `${prefijo}${String(maximo + 1).padStart(3, '0')}`;
}

/** @param {string} valor */
export function fechaPrisma(valor) {
	return new Date(`${valor}T12:00:00.000Z`);
}

/** @param {{ descripcion: string, cantidad: number, precio: number }[]} conceptos */
export function conceptosPersistidos(conceptos) {
	const filas = conceptos.map((concepto) => {
		const subtotal = redondear(concepto.cantidad * concepto.precio);
		return {
			descripcion: concepto.descripcion,
			cantidad: concepto.cantidad,
			precioUnitario: concepto.precio,
			subtotal
		};
	});
	return { filas, ...calcularTotales(conceptos) };
}

/** @param {string | null | undefined} userId */
export async function usuarioHistorial(userId) {
	if (!userId) return { usuarioId: null, usuarioNombre: null };
	try {
		const user = await clerkClient.users.getUser(userId);
		const correo =
			user.emailAddresses?.find((item) => item.id === user.primaryEmailAddressId)?.emailAddress ??
			user.emailAddresses?.[0]?.emailAddress;
		const nombre = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
		return { usuarioId: userId, usuarioNombre: nombre || correo || userId };
	} catch {
		return { usuarioId: userId, usuarioNombre: userId };
	}
}
