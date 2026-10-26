import { z } from 'zod';

const opcional = z.string().trim().transform((valor) => (valor ? valor : null));

const clienteSchema = z.object({
	nombre: z.string().trim().min(1, 'El nombre es obligatorio'),
	empresa: opcional,
	rfc: z
		.string()
		.trim()
		.transform((valor) => valor.toUpperCase())
		.refine((valor) => valor === '' || (valor.length >= 12 && valor.length <= 13), {
			message: 'El RFC debe tener 12 o 13 caracteres'
		})
		.transform((valor) => (valor ? valor : null)),
	correo: z.string().trim().min(1, 'El correo es obligatorio').email('El correo no es válido'),
	telefono: opcional,
	direccion: opcional,
	notas: opcional
});

/** @param {FormData} formData */
export function valoresCliente(formData) {
	return {
		id: String(formData.get('id') ?? ''),
		nombre: String(formData.get('nombre') ?? ''),
		empresa: String(formData.get('empresa') ?? ''),
		rfc: String(formData.get('rfc') ?? ''),
		correo: String(formData.get('correo') ?? ''),
		telefono: String(formData.get('telefono') ?? ''),
		direccion: String(formData.get('direccion') ?? ''),
		notas: String(formData.get('notas') ?? '')
	};
}

/** @param {ReturnType<typeof valoresCliente>} valores */
export function validarCliente(valores) {
	return clienteSchema.safeParse(valores);
}

/** @param {z.ZodError} error */
export function erroresCliente(error) {
	/** @type {Record<string, string>} */
	const errores = {};
	for (const issue of error.issues) {
		const campo = String(issue.path[0] ?? 'form');
		if (!errores[campo]) errores[campo] = issue.message;
	}
	return errores;
}
