/**
 * Gera docs/openapi.json a partir da especificação servida pela API (GET /openapi.json).
 * Uso: `npm run docs:openapi` (em backend/). Rode depois de mudar alguma rota.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { especificacaoOpenApi } from '../src/compartilhado/fronteira/documentacao/openapi';

const destino = resolve(__dirname, '..', '..', 'docs', 'openapi.json');
writeFileSync(destino, `${JSON.stringify(especificacaoOpenApi, null, 2)}\n`);
console.log(`Especificação OpenAPI gravada em ${destino}`);
