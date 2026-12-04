-- SD10 / RFA_05: quem registra a ocorrência recebe as notificações dela.
-- As ocorrências criadas antes da tabela inscricoes_notificacao (fase 3) ficaram sem
-- a inscrição do dono; esta migração completa esses registros.
INSERT INTO "inscricoes_notificacao" ("ocorrencia_id", "usuario_id")
SELECT "id", "cidadao_id" FROM "ocorrencias"
ON CONFLICT DO NOTHING;
