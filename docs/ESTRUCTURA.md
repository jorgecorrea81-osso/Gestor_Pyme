# Estructura del código fuente

El código completo del sistema está en este repositorio. Resumen de carpetas relevantes:

## `src/routes`

Rutas de la aplicación (SvelteKit):

- `(dashboard)/dashboard` — panel de indicadores
- `(dashboard)/clientes` — listado, alta/edición y detalle del cliente
- `(dashboard)/cotizaciones` — listado, nueva, detalle, edición y PDF
- `(dashboard)/reportes` — UI de reportes y endpoint de descarga
- `cobranza` — cartera pendiente, antigüedad y recordatorios
- `sign-in` — autenticación

## `src/lib`

- `components/ui` — componentes reutilizables (Button, Card, Table, Dialog, Select…)
- `server/saldo.js` — cálculos de saldo, crédito y cartera (compartidos con Cobranza y Reportes)
- `server/reportes/` — consultas y generadores Excel / CSV / PDF
- `server/pdf-cotizacion.js` — PDF de cotización
- `server/archivos.js` — documentos de cliente en Supabase
- `email.js` / `emailTemplates.js` — envío con Resend

## `prisma`

- `schema.prisma` — modelos: Cliente, Cotizacion, Concepto, Pago, AplicacionPago, HistorialCot, ArchivoCliente
- `migrations/` — historial de migraciones SQL

## Dependencias

Definidas en `package.json` y bloqueadas en `package-lock.json`.
