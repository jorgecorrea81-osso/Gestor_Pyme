# GestorPyme

Sistema web para un **despacho / PYME de servicios**: gestiona clientes, cotizaciones, facturación, cobranza, pagos, documentos y reportes descargables.

Repositorio: [github.com/jorgecorrea81-osso/Gestor_Pyme](https://github.com/jorgecorrea81-osso/Gestor_Pyme)

> **Importante para evaluación:** el repositorio debe estar en **modo público** para que se pueda leer este README sin iniciar sesión.  
> En GitHub: *Settings → General → Danger Zone → Change repository visibility → Public*.

---

## Descripción del sistema

GestorPyme centraliza el ciclo comercial y de cobranza:

1. Alta y seguimiento de **clientes** (con documentos adjuntos).
2. Elaboración de **cotizaciones** con conceptos, IVA, PDF y envío por correo.
3. Flujo de estados hasta **facturación**.
4. Registro de **pagos**, aplicación de saldo a favor y vista de **cartera / antigüedad**.
5. **Dashboard** con indicadores del mes.
6. **Reportes** exportables en Excel (`.xlsx`), CSV y PDF.

No es un ERP de inventario físico: el núcleo es **clientes + cotizaciones + cobranza** (adecuado a un despacho de servicios).

---

## Módulos

| Módulo | Ruta | Qué hace |
| --- | --- | --- |
| Dashboard | `/dashboard` | KPIs del mes (facturado, cobrado, cartera) y gráficas |
| Clientes | `/clientes` | CRUD, activar/desactivar, documentos, pagos y saldo a favor |
| Cotizaciones | `/cotizaciones` | Crear/editar, estados, PDF, correo al cliente |
| Cobranza | `/cobranza` | Cartera pendiente, antigüedad, recordatorios, saldos a favor |
| Reportes | `/reportes` | 8 reportes descargables (Excel / CSV / PDF) |
| Autenticación | `/sign-in` | Inicio de sesión con Clerk |

### Reportes incluidos

1. Cobranza pendiente (antigüedad de saldos)  
2. Status de cotizaciones  
3. Clientes con pagos atrasados  
4. Estado de cuenta por cliente  
5. Pagos recibidos  
6. Facturación por mes  
7. Saldos a favor  
8. Cotizaciones por vencer  

---

## Tecnologías

| Área | Stack |
| --- | --- |
| Frontend / app | SvelteKit 3, Svelte 5, Tailwind CSS 4, shadcn-svelte / bits-ui |
| Backend | SvelteKit (Node adapter), Prisma 6 |
| Base de datos | PostgreSQL |
| Auth | Clerk (`svelte-clerk`) |
| Correo | Resend |
| Archivos | Supabase Storage |
| Reportes / PDF | exceljs, pdfkit |
| Gráficas | Chart.js / svelte-chartjs |
| Validación | Zod |
| Despliegue | Compatible con Render (adapter-node) |

Archivo de dependencias: [`package.json`](./package.json) (Node.js / npm).

---

## Estructura del proyecto

```text
Gestor_PYME/
├── prisma/                 # schema.prisma y migraciones
├── scripts/                # scripts de datos de ejemplo
├── src/
│   ├── lib/
│   │   ├── components/     # UI (Card, Table, Dialog…) y componentes propios
│   │   └── server/         # Prisma, PDF, saldo, reportes, archivos
│   └── routes/
│       ├── (dashboard)/    # clientes, cotizaciones, dashboard, reportes
│       ├── cobranza/
│       └── sign-in/
├── static/                 # assets públicos (logo)
├── docs/                   # evidencia y notas de funcionamiento
├── .env.example            # variables de entorno (sin secretos)
├── package.json
└── README.md
```

Detalle adicional: [`docs/ESTRUCTURA.md`](./docs/ESTRUCTURA.md).

---

## Requisitos

- Node.js 20+ (recomendado 22)
- npm
- PostgreSQL accesible (local o en la nube)
- Cuentas / llaves de: Clerk, Resend, Supabase (para documentos)

---

## Instalación y ejecución

```bash
# 1) Clonar
git clone https://github.com/jorgecorrea81-osso/Gestor_Pyme.git
cd Gestor_Pyme

# 2) Instalar dependencias
npm install

# 3) Variables de entorno
copy .env.example .env
# Edita .env con tus llaves reales (Windows). En macOS/Linux: cp .env.example .env

# 4) Base de datos
npx prisma migrate deploy
npx prisma generate

# 5) Desarrollo
npm run dev
```

Abre la URL que muestre Vite (normalmente `http://localhost:5173`).

### Build de producción

```bash
npm run build
npm run preview
```

---

## Evidencia de funcionamiento

- Guía breve y checklist de demo: [`docs/EVIDENCIA.md`](./docs/EVIDENCIA.md)
- Capturas / material visual: carpeta [`docs/capturas/`](./docs/capturas/) (añade ahí las pantallas del sistema en uso)

Flujo mínimo para demostrar el sistema:

1. Iniciar sesión  
2. Crear un cliente  
3. Crear una cotización → enviarla → aprobar → facturar  
4. Registrar un pago y revisar **Cobranza**  
5. Descargar un reporte desde **Reportes**  

---

## Historial de desarrollo

El proyecto tiene un historial de commits descriptivos en `main` (ejemplos):

- Módulo de cotizaciones  
- Pagos y vista de cobranza  
- Correos con Resend  
- Dashboard con indicadores  
- PDF de cotizaciones  
- Documentos en alta de cliente  
- Antigüedad, crédito y listados móviles  
- Sección de Reportes (Excel, CSV, PDF)  

```bash
git log --oneline
```

---

## Licencia

Este proyecto se distribuye bajo la licencia MIT. Ver [`LICENSE`](./LICENSE).

---

## Autor

Proyecto académico / personal de desarrollo asistido — GestorPyme (despacho PYME).
