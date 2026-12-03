# Evidencia de funcionamiento

## Demo rápida (5–10 minutos)

| Paso | Acción | Resultado esperado |
| --- | --- | --- |
| 1 | Abrir la app e iniciar sesión (Clerk) | Acceso al Dashboard |
| 2 | **Clientes → Nuevo cliente** | Cliente visible en el listado |
| 3 | **Cotizaciones → Nueva** con conceptos | Cotización en borrador |
| 4 | Enviar al cliente | Estado ENVIADA; historial con nota de correo |
| 5 | Aprobar → Facturar (folio + fecha) | Entra a cartera / Cobranza |
| 6 | Registrar pago parcial o total | Saldo pendiente actualizado |
| 7 | **Cobranza** | Factura en antigüedad; gráfica de saldos |
| 8 | **Reportes** → descargar Excel/CSV/PDF | Archivo `nombre-AAAA-MM-DD.ext` |

## Capturas de pantalla

Coloca aquí (o en `docs/capturas/`) imágenes del sistema en uso, por ejemplo:

1. `01-dashboard.png` — indicadores del mes  
2. `02-clientes.png` — listado / ficha de cliente  
3. `03-cotizacion.png` — detalle con estados  
4. `04-cobranza.png` — cartera y antigüedad  
5. `05-reportes.png` — sección de reportes  

Si el sistema está desplegado (p. ej. Render), incluye también la **URL pública** de la demo en este archivo.

## URL de demo (opcional)

```text
https://TU-SERVICIO.onrender.com
```

## Cómo generar capturas en Windows

1. Abre la app en el navegador.  
2. `Win + Shift + S` para recortar la pantalla.  
3. Guarda el PNG en `docs/capturas/` con el nombre sugerido.  
4. Haz commit de las imágenes.
