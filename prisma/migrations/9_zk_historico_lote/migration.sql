-- Histórico de lotes do animal (entrada, saída e motivo) e % do peso vivo gravado em cada trato

-- CreateTable
CREATE TABLE "animal_lot_stays" (
    "id" TEXT NOT NULL,
    "animalId" TEXT NOT NULL,
    "lotId" TEXT,
    "lotName" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "exitReason" TEXT,
    "toLotName" TEXT,
    "exitWeight" DOUBLE PRECISION,
    "expectedWeight" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_lot_stays_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "animal_lot_stays_animalId_startDate_idx" ON "animal_lot_stays"("animalId", "startDate");

-- CreateIndex
CREATE INDEX "animal_lot_stays_lotId_idx" ON "animal_lot_stays"("lotId");

-- AddForeignKey
ALTER TABLE "animal_lot_stays" ADD CONSTRAINT "animal_lot_stays_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "animal_lot_stays" ADD CONSTRAINT "animal_lot_stays_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "lot_feedings" ADD COLUMN "percent" DOUBLE PRECISION;

-- Animais que já estão num lote: começam com "entrou no lote em <data de início do lote>"
INSERT INTO "animal_lot_stays" ("id", "animalId", "lotId", "lotName", "startDate")
SELECT 'stay_' || a."id", a."id", l."id", l."name", l."startDate"
FROM "animals" a
JOIN "lots" l ON l."id" = a."lotId";

-- Tratos já lançados: o % do peso vivo atual do produto no lote
UPDATE "lot_feedings" f
SET "percent" = ls."percent"
FROM "lot_supplies" ls
WHERE ls."lotId" = f."lotId" AND ls."supplyId" = f."supplyId" AND f."percent" IS NULL;
