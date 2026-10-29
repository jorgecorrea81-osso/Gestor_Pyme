-- DropForeignKey
ALTER TABLE "Pago" DROP CONSTRAINT "Pago_cotizacionId_fkey";

-- AlterTable
ALTER TABLE "Cotizacion" ADD COLUMN     "facturaFolio" TEXT,
ADD COLUMN     "fechaFactura" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "HistorialCot" ADD COLUMN     "usuarioId" TEXT,
ADD COLUMN     "usuarioNombre" TEXT;

-- AlterTable
ALTER TABLE "Pago" ADD COLUMN     "clienteId" TEXT,
ALTER COLUMN "cotizacionId" DROP NOT NULL;

-- Backfill the client from the quote each existing payment was recorded against.
UPDATE "Pago" AS p
SET "clienteId" = c."clienteId"
FROM "Cotizacion" AS c
WHERE c.id = p."cotizacionId";

ALTER TABLE "Pago" ALTER COLUMN "clienteId" SET NOT NULL;

-- CreateTable
CREATE TABLE "AplicacionPago" (
    "id" TEXT NOT NULL,
    "pagoId" TEXT NOT NULL,
    "cotizacionId" TEXT NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AplicacionPago_pkey" PRIMARY KEY ("id")
);

-- Keep payments on FACTURADA and PAGADA applied to those quotes.
-- Payments on APROBADA are left unapplied, so they become saldo a favor.
INSERT INTO "AplicacionPago" ("id", "pagoId", "cotizacionId", "monto", "creadoEn")
SELECT gen_random_uuid()::text, p.id, p."cotizacionId", p.monto, p."creadoEn"
FROM "Pago" AS p
JOIN "Cotizacion" AS c ON c.id = p."cotizacionId"
WHERE c.estado IN ('FACTURADA', 'PAGADA');

-- Fully paid quotes become invoices before PAGADA is removed from the enum.
UPDATE "Cotizacion" SET estado = 'FACTURADA' WHERE estado = 'PAGADA';
UPDATE "HistorialCot" SET "estadoNuevo" = 'FACTURADA' WHERE "estadoNuevo" = 'PAGADA';
UPDATE "HistorialCot" SET "estadoAnterior" = 'FACTURADA' WHERE "estadoAnterior" = 'PAGADA';

-- Replace enum without PAGADA
CREATE TYPE "EstadoCot_new" AS ENUM ('BORRADOR', 'ENVIADA', 'APROBADA', 'RECHAZADA', 'FACTURADA');

ALTER TABLE "Cotizacion" ALTER COLUMN "estado" DROP DEFAULT;
ALTER TABLE "Cotizacion" ALTER COLUMN "estado" TYPE "EstadoCot_new" USING ("estado"::text::"EstadoCot_new");
ALTER TABLE "HistorialCot" ALTER COLUMN "estadoAnterior" TYPE "EstadoCot_new" USING ("estadoAnterior"::text::"EstadoCot_new");
ALTER TABLE "HistorialCot" ALTER COLUMN "estadoNuevo" TYPE "EstadoCot_new" USING ("estadoNuevo"::text::"EstadoCot_new");

ALTER TYPE "EstadoCot" RENAME TO "EstadoCot_old";
ALTER TYPE "EstadoCot_new" RENAME TO "EstadoCot";
DROP TYPE "EstadoCot_old";

ALTER TABLE "Cotizacion" ALTER COLUMN "estado" SET DEFAULT 'BORRADOR';

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_cotizacionId_fkey" FOREIGN KEY ("cotizacionId") REFERENCES "Cotizacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AplicacionPago" ADD CONSTRAINT "AplicacionPago_pagoId_fkey" FOREIGN KEY ("pagoId") REFERENCES "Pago"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AplicacionPago" ADD CONSTRAINT "AplicacionPago_cotizacionId_fkey" FOREIGN KEY ("cotizacionId") REFERENCES "Cotizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
