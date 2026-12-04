import type { Express } from 'express';
import request from 'supertest';
import { configurarApp } from '../../../configurar-app';
import { NotificacaoRepositorioEmMemoria } from '../../../modulos/ocorrencias/testes/notificacao-repositorio-em-memoria';
import { NotificadorFalso } from '../../../modulos/ocorrencias/testes/notificador-falso';
import { ArmazenadorFotosFalso } from '../../../modulos/ocorrencias/testes/armazenador-fotos-falso';
import { OcorrenciaRepositorioEmMemoria } from '../../../modulos/ocorrencias/testes/ocorrencia-repositorio-em-memoria';
import { JwtEmissorToken } from '../../../modulos/usuarios/infraestrutura/jwt-emissor-token';
import { UsuarioRepositorioEmMemoria } from '../../../modulos/usuarios/testes/usuario-repositorio-em-memoria';
import { especificacaoOpenApi } from './openapi';

type Camada = { route?: { path: string | string[]; methods: Record<string, boolean> }; handle?: { stack?: Camada[] } };

/** Percorre os routers do Express e lista "MÉTODO /caminho" de todas as rotas registradas. */
function rotasRegistradas(pilha: Camada[]): string[] {
  return pilha.flatMap((camada) => {
    if (camada.route) {
      const caminhos = Array.isArray(camada.route.path) ? camada.route.path : [camada.route.path];
      return caminhos.flatMap((caminho) =>
        Object.keys(camada.route!.methods).map((metodo) => `${metodo.toUpperCase()} ${caminho.replace(/:(\w+)/g, '{$1}')}`),
      );
    }
    return camada.handle?.stack ? rotasRegistradas(camada.handle.stack) : [];
  });
}

/** Testes da documentação Swagger: a especificação precisa descrever exatamente as rotas da API. */
describe('Documentação Swagger (OpenAPI)', () => {
  let app: Express;

  beforeEach(() => {
    const ocorrencias = new OcorrenciaRepositorioEmMemoria();
    app = configurarApp({
      usuarios: new UsuarioRepositorioEmMemoria(),
      tokens: new JwtEmissorToken('segredo-de-teste'),
      ocorrencias,
      fotos: new ArmazenadorFotosFalso(),
      notificacoes: new NotificacaoRepositorioEmMemoria(ocorrencias),
      notificador: new NotificadorFalso(),
    });
  });

  it('GET /openapi.json devolve a especificação OpenAPI 3', async () => {
    const res = await request(app).get('/openapi.json').expect(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.info.title).toBe('API SOS Manaus');
  });

  it('GET /docs abre o Swagger UI apontando para /openapi.json', async () => {
    const res = await request(app).get('/docs').expect(200).expect('Content-Type', /html/);
    expect(res.text).toContain('SwaggerUIBundle');
    expect(res.text).toContain("url: '/openapi.json'");
  });

  it('toda rota da API está documentada, e toda rota documentada existe', () => {
    const tecnicas = new Set(['GET /openapi.json', 'GET /docs', 'GET /docs/']);
    const registradas = new Set(
      rotasRegistradas((app as unknown as { router: { stack: Camada[] } }).router.stack).filter((r) => !tecnicas.has(r)),
    );
    const documentadas = new Set(
      Object.entries(especificacaoOpenApi.paths).flatMap(([caminho, operacoes]) =>
        Object.keys(operacoes).map((metodo) => `${metodo.toUpperCase()} ${caminho}`),
      ),
    );
    // /fotos é servido como arquivo estático (express.static), não como rota
    documentadas.delete('GET /fotos/{arquivo}');

    expect(registradas.size).toBeGreaterThan(20);
    expect([...registradas].filter((r) => !documentadas.has(r))).toEqual([]); // rotas sem documentação
    expect([...documentadas].filter((r) => !registradas.has(r))).toEqual([]); // documentação de rota inexistente
  });

  it('todo $ref aponta para um componente que existe', () => {
    const texto = JSON.stringify(especificacaoOpenApi);
    const refs = [...texto.matchAll(/"\$ref":"#\/components\/(schemas|responses)\/(\w+)"/g)];
    const componentes = especificacaoOpenApi.components as unknown as Record<string, Record<string, unknown>>;
    expect(refs.filter(([, tipo, nome]) => !(nome in componentes[tipo]))).toEqual([]);
  });
});
