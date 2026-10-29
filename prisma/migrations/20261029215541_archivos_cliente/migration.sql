-- CreateTable
CREATE TABLE "ArchivoCliente" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "nombreOriginal" TEXT NOT NULL,
    "ruta" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArchivoCliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ArchivoCliente_clienteId_idx" ON "ArchivoCliente"("clienteId");

-- AddForeignKey
ALTER TABLE "ArchivoCliente" ADD CONSTRAINT "ArchivoCliente_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
