-- Fase 3: E-OCORRÊNCIA (Diagrama de Classes de Entidades) e o ciclo de status
-- do Diagrama de Estados – Ocorrência (RC, EA, ED, RS, RU).

-- CreateEnum
CREATE TYPE "Categoria" AS ENUM ('BURACO', 'ILUMINACAO', 'LIXO', 'ALAGAMENTO', 'AGUA_ESGOTO', 'SEGURANCA', 'OUTROS');

-- CreateEnum
CREATE TYPE "StatusOcorrencia" AS ENUM ('RC', 'EA', 'ED', 'RS', 'RU');

-- CreateTable
CREATE TABLE "ocorrencias" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "cidadao_id" TEXT NOT NULL,
    "foto" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "endereco" TEXT,
    "bairro" TEXT,
    "categoria" "Categoria" NOT NULL,
    "descricao" TEXT NOT NULL,
    "status" "StatusOcorrencia" NOT NULL DEFAULT 'RC',
    "observacao_interna" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "removida_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ocorrencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_status" (
    "id" TEXT NOT NULL,
    "ocorrencia_id" TEXT NOT NULL,
    "status" "StatusOcorrencia" NOT NULL,
    "observacao" TEXT,
    "autor_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_status_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ocorrencias_numero_key" ON "ocorrencias"("numero");

-- CreateIndex
CREATE INDEX "ocorrencias_categoria_status_idx" ON "ocorrencias"("categoria", "status");

-- CreateIndex
CREATE INDEX "ocorrencias_cidadao_id_idx" ON "ocorrencias"("cidadao_id");

-- CreateIndex
CREATE INDEX "historico_status_ocorrencia_id_idx" ON "historico_status"("ocorrencia_id");

-- AddForeignKey
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_cidadao_id_fkey" FOREIGN KEY ("cidadao_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_removida_por_id_fkey" FOREIGN KEY ("removida_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_ocorrencia_id_fkey" FOREIGN KEY ("ocorrencia_id") REFERENCES "ocorrencias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
