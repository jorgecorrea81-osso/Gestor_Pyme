import { formatearDinero } from '#lib/formato';
import { fromEmail, resend } from '#lib/server/resend';

/** @param {unknown} valor */
function escapar(valor) {
	return String(valor ?? '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

/**
 * @param {{
 *   cliente: { nombre: string, correo: string },
 *   cotizacion: { numero: string, subtotal: number, iva: number, total: number },
 *   conceptos: { descripcion: string, cantidad: number, precioUnitario: number, subtotal: number }[]
 * }} datos
 */
export async function enviarCotizacion(datos) {
	if (!fromEmail) return { ok: false, error: 'Falta FROM_EMAIL' };
	if (!datos.cliente.correo) return { ok: false, error: 'El cliente no tiene correo' };

	const filas = datos.conceptos
		.map(
			(concepto) => `<tr>
				<td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${escapar(concepto.descripcion)}</td>
				<td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:center;">${escapar(concepto.cantidad)}</td>
				<td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">${escapar(formatearDinero(concepto.precioUnitario))}</td>
				<td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;text-align:right;">${escapar(formatearDinero(concepto.subtotal))}</td>
			</tr>`
		)
		.join('');

	const html = `<!DOCTYPE html>
<html lang="es">
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:24px;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#4f46e5;padding:24px 32px;">
      <h1 style="color:#ffffff;margin:0;font-size:22px;">Cotización ${escapar(datos.cotizacion.numero)}</h1>
    </div>
    <div style="padding:32px;">
      <p style="color:#334155;font-size:15px;">Estimado/a <strong>${escapar(datos.cliente.nombre)}</strong>,</p>
      <p style="color:#334155;font-size:15px;">Le enviamos la cotización <strong>${escapar(datos.cotizacion.numero)}</strong> con el siguiente desglose:</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="padding:10px 12px;text-align:left;">Descripción</th>
            <th style="padding:10px 12px;text-align:center;">Cant.</th>
            <th style="padding:10px 12px;text-align:right;">Precio</th>
            <th style="padding:10px 12px;text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>
      <p style="text-align:right;color:#64748b;margin:4px 0;">Subtotal: ${escapar(formatearDinero(datos.cotizacion.subtotal))}</p>
      <p style="text-align:right;color:#64748b;margin:4px 0;">IVA (16%): ${escapar(formatearDinero(datos.cotizacion.iva))}</p>
      <p style="text-align:right;color:#4f46e5;font-size:20px;font-weight:700;margin:8px 0 0;">Total: ${escapar(formatearDinero(datos.cotizacion.total))}</p>
    </div>
  </div>
</body>
</html>`;

	try {
		const { data, error } = await resend.emails.send({
			from: fromEmail,
			to: [datos.cliente.correo],
			subject: `Cotización ${datos.cotizacion.numero}`,
			html
		});
		if (error) return { ok: false, error: error.message };
		return { ok: true, id: data?.id ?? '' };
	} catch (error) {
		const mensaje = error instanceof Error ? error.message : 'No se pudo enviar el correo';
		return { ok: false, error: mensaje };
	}
}

/**
 * @param {{
 *   cliente: { nombre: string, correo: string },
 *   cotizacion: { numero: string, total: number },
 *   pagado: number,
 *   pendiente: number,
 *   dias: number
 * }} datos
 */
export async function enviarRecordatorio(datos) {
	if (!fromEmail) return { ok: false, error: 'Falta FROM_EMAIL' };
	if (!datos.cliente.correo) return { ok: false, error: 'El cliente no tiene correo' };

	const html = `<!DOCTYPE html>
<html lang="es">
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:24px;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#b45309;padding:24px 32px;">
      <h1 style="color:#ffffff;margin:0;font-size:22px;">Recordatorio de pago</h1>
    </div>
    <div style="padding:32px;color:#334155;font-size:15px;">
      <p>Estimado/a <strong>${escapar(datos.cliente.nombre)}</strong>,</p>
      <p>Le recordamos que la cotización <strong>${escapar(datos.cotizacion.numero)}</strong> tiene un saldo pendiente.</p>
      <p style="margin:20px 0;padding:16px;background:#fffbeb;border-radius:8px;">
        Total: ${escapar(formatearDinero(datos.cotizacion.total))}<br>
        Pagado: ${escapar(formatearDinero(datos.pagado))}<br>
        <strong>Pendiente: ${escapar(formatearDinero(datos.pendiente))}</strong><br>
        Días transcurridos: ${escapar(datos.dias)}
      </p>
      <p>Quedamos atentos para recibir su pago.</p>
    </div>
  </div>
</body>
</html>`;

	try {
		const { data, error } = await resend.emails.send({
			from: fromEmail,
			to: [datos.cliente.correo],
			subject: `Recordatorio de pago ${datos.cotizacion.numero}`,
			html
		});
		if (error) return { ok: false, error: error.message };
		return { ok: true, id: data?.id ?? '' };
	} catch (error) {
		const mensaje = error instanceof Error ? error.message : 'No se pudo enviar el recordatorio';
		return { ok: false, error: mensaje };
	}
}
