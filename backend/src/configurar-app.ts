import express from 'express';
import { fronteiraDocumentacao } from './compartilhado/fronteira/documentacao/swagger.fronteira';
import { tratarErroHttp } from './compartilhado/fronteira/erro-http';
import { limitarRequisicoes } from './compartilhado/fronteira/limitar-requisicoes';
import { AdministradorControle } from './modulos/usuarios/controle/administrador.controle';
import { CidadaoControle } from './modulos/usuarios/controle/cidadao.controle';
import { CifradorSenha } from './modulos/usuarios/controle/portas/cifrador-senha';
import { EmissorToken } from './modulos/usuarios/controle/portas/emissor-token';
import { UsuarioControle } from './modulos/usuarios/controle/usuario.controle';
import { UsuarioRepositorio } from './modulos/usuarios/entidade/usuario.repositorio';
import { fronteiraAdministrador } from './modulos/usuarios/fronteira/administrador.fronteira';
import { fronteiraCidadao } from './modulos/usuarios/fronteira/cidadao.fronteira';
import { fronteiraUsuario } from './modulos/usuarios/fronteira/usuario.fronteira';
import { BcryptCifradorSenha } from './modulos/usuarios/infraestrutura/bcrypt-cifrador-senha';
import { MapaControle } from './modulos/ocorrencias/controle/mapa.controle';
import { OcorrenciaControle } from './modulos/ocorrencias/controle/ocorrencia.controle';
import { ArmazenadorFotos } from './modulos/ocorrencias/controle/portas/armazenador-fotos';
import { Notificador } from './modulos/ocorrencias/controle/portas/notificador';
import { NotificacaoRepositorio } from './modulos/ocorrencias/entidade/notificacao.repositorio';
import { OcorrenciaRepositorio } from './modulos/ocorrencias/entidade/ocorrencia.repositorio';
import { fronteiraMapa } from './modulos/ocorrencias/fronteira/mapa.fronteira';
import { fronteiraOcorrencia } from './modulos/ocorrencias/fronteira/ocorrencia.fronteira';
import { LogNotificador } from './modulos/ocorrencias/infraestrutura/log-notificador';
import { verificarSaude } from './modulos/saude/fronteira/saude.controller';

/** Dependências de infraestrutura que a API recebe (os testes trocam o repositório por um em memória). */
export interface DependenciasApp {
  usuarios: UsuarioRepositorio;
  tokens: EmissorToken;
  cifrador?: CifradorSenha;
  ocorrencias: OcorrenciaRepositorio;
  fotos: ArmazenadorFotos;
  /** Consultas de E-NOTIFICAÇÃO (SD10). */
  notificacoes: NotificacaoRepositorio;
  /** Entrega das notificações por push (padrão: só registra no log). */
  notificador?: Notificador;
  /** Pasta das fotos gravadas pelo DiscoArmazenadorFotos, servida em GET /fotos/<arquivo>. */
  diretorioFotos?: string;
  /** Código de acesso da prefeitura para o autocadastro de administrador no painel (SD17). Vazio = desligado. */
  codigoCadastroAdministrador?: string;
}

/**
 * Monta a API Express e liga cada FRONTEIRA ao seu CONTROLE, como no
 * Diagrama de Classes Geral:
 *
 *   F-USUÁRIO       → C-USUÁRIO        (UC01 Login, UC03 Remover usuário e a lista buscarUsuario())
 *   F-ADMINISTRADOR → C-ADMINISTRADOR  (UC02 Cadastrar gestor, UC17 Cadastrar administrador,
 *                                       inclusive o autocadastro pela tela do painel)
 *   F-CIDADÃO       → C-CIDADÃO        (UC04 Cadastrar cidadão, UC07 Editar informações)
 *   F-CIDADÃO       → C-OCORRÊNCIA     (UC06 Avaliar resolução, SD06)
 *   F-OCORRÊNCIA    → C-OCORRÊNCIA     (UC05, UC08, UC09, UC10, UC12, UC13, UC14, UC15, UC16)
 *   F-MAPA          → C-MAPA           (UC11 Ver mapa das ocorrências)
 *
 * Os controles de usuário usam a entidade E-USUÁRIO (via UsuarioRepositorio);
 * C-OCORRÊNCIA e C-MAPA usam E-OCORRÊNCIA (via OcorrenciaRepositorio), que cria
 * E-AVALIAÇÃO (SD06) e E-NOTIFICAÇÃO (SD10).
 */
export function configurarApp({
  usuarios,
  tokens,
  cifrador = new BcryptCifradorSenha(),
  ocorrencias,
  fotos,
  notificacoes,
  notificador = new LogNotificador(),
  diretorioFotos,
  codigoCadastroAdministrador,
}: DependenciasApp) {
  const app = express();

  // Controles (C-*) do Diagrama de Classes Geral
  const usuarioControle = new UsuarioControle(usuarios, cifrador, tokens);
  const administradorControle = new AdministradorControle(usuarios, cifrador, tokens, codigoCadastroAdministrador);
  const cidadaoControle = new CidadaoControle(usuarios, cifrador);
  const ocorrenciaControle = new OcorrenciaControle(ocorrencias, fotos, notificacoes, notificador);
  const mapaControle = new MapaControle(ocorrencias);

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      // PATCH: SD07 (editar informações). DELETE: SD03 (remover usuário).
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.get('/health', verificarSaude);
  // Documentação Swagger: GET /docs (Swagger UI) e GET /openapi.json (especificação OpenAPI 3)
  app.use(fronteiraDocumentacao());
  if (diretorioFotos) {
    // Atributo `foto` de E-OCORRÊNCIA: as fotos gravadas em disco ficam acessíveis por URL.
    app.use('/fotos', express.static(diretorioFotos, { index: false, dotfiles: 'ignore', fallthrough: false }));
  }
  app.use(limitarRequisicoes(60)); // RNF03: limite global por IP

  // JSON de até 100 KB em todas as rotas, menos no registro de ocorrência (SD08), que traz a foto
  // e tem o próprio leitor de até 8 MB em F-OCORRÊNCIA.
  const lerJson = express.json();
  app.use((req, res, next) => (req.method === 'POST' && req.path === '/ocorrencias' ? next() : lerJson(req, res, next)));

  // Fronteiras (F-*) do Diagrama de Classes Geral
  app.use(fronteiraUsuario(usuarioControle));
  app.use(fronteiraAdministrador(administradorControle, usuarioControle));
  app.use(fronteiraCidadao(cidadaoControle, usuarioControle, ocorrenciaControle));
  app.use(fronteiraOcorrencia(ocorrenciaControle, usuarioControle));
  app.use(fronteiraMapa(mapaControle, usuarioControle));

  app.use((_req, res) => {
    res.status(404).json({ statusCode: 404, message: 'Rota não encontrada.' });
  });
  app.use(tratarErroHttp);
  return app;
}
