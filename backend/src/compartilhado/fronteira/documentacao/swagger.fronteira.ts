import { Router } from 'express';
import { especificacaoOpenApi } from './openapi';

/** Versão do Swagger UI carregada do CDN jsDelivr (o navegador de quem abre /docs precisa de internet). */
const SWAGGER_UI = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14';

const pagina = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>API SOS Manaus – Swagger</title>
  <link rel="stylesheet" href="${SWAGGER_UI}/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_UI}/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: '/openapi.json',
      dom_id: '#swagger-ui',
      persistAuthorization: true,
      docExpansion: 'list',
      tryItOutEnabled: true,
    });
  </script>
</body>
</html>`;

/**
 * FRONTEIRA técnica de documentação (Swagger / OpenAPI 3).
 *
 *   GET /openapi.json   especificação OpenAPI de todas as rotas (ver openapi.ts)
 *   GET /docs           Swagger UI para ler e testar a API pelo navegador
 */
export function fronteiraDocumentacao(): Router {
  const rotas = Router();
  rotas.get('/openapi.json', (_req, res) => {
    res.json(especificacaoOpenApi);
  });
  rotas.get(['/docs', '/docs/'], (_req, res) => {
    res.type('html').send(pagina);
  });
  return rotas;
}
