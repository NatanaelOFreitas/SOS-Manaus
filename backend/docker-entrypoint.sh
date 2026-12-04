#!/bin/sh
# Inicialização do container da API. Cada etapa aparece no log
# (docker compose logs api) para ficar fácil saber onde algo falhou.
set -e

echo "[1/3] Aplicando migrações no banco..."
npx prisma migrate deploy

echo "[2/3] Provisionando o administrador inicial e os usuários de teste (seed)..."
npx prisma db seed

echo "[3/3] Iniciando a API..."
exec node dist/main.js
