import { FROM_EMAIL, RESEND_API_KEY } from '$app/env/private';
import { Resend } from 'resend';

const resend = new Resend(RESEND_API_KEY);

/**
 * @param {{
 *   to: string,
 *   subject: string,
 *   html: string,
 *   attachments?: { filename: string, content: Buffer }[]
 * }} mensaje
 */
export async function sendEmail({ to, subject, html, attachments }) {
	try {
		const { data, error } = await resend.emails.send({
			from: FROM_EMAIL,
			to: [to],
			subject,
			html,
			...(attachments?.length
				? {
						attachments: attachments.map((adjunto) => ({
							filename: adjunto.filename,
							content: adjunto.content
						}))
					}
				: {})
		});

		if (error) {
			console.error('[Resend] Error al enviar:', error);
			return { ok: false, error: error.message ?? 'No se pudo enviar el correo' };
		}

		console.log('[Resend] Correo enviado. ID:', data?.id);
		return { ok: true, id: data?.id ?? '' };
	} catch (err) {
		console.error('[Resend] Excepción:', err);
		const mensaje = err instanceof Error ? err.message : 'No se pudo enviar el correo';
		return { ok: false, error: mensaje };
	}
}
