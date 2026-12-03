import express from 'express';
import { tratarErroHttp } from './compartilhado/fronteira/erro-http';
import { limitarRequisicoes } from './compartilhado/fronteira/limitar-requisicoes';
import { AutenticacaoControle } from './modulos/autenticacao/controle/autenticacao.controle';
import { UsuarioRepositorio } from './modulos/autenticacao/entidade/usuario.repositorio';
import { rotasAutenticacao } from './modulos/autenticacao/fronteira/autenticacao.controller';
import { BcryptCifradorSenha } from './modulos/autenticacao/infraestrutura/bcrypt-cifrador-senha';
import { JwtEmissorToken } from './modulos/autenticacao/infraestrutura/jwt-emissor-token';
import { verificarSaude } from './modulos/saude/fronteira/saude.controller';

/** Monta a API Express e liga a fronteira ao controle e às suas dependências. */
export function configurarApp(usuarios: UsuarioRepositorio, jwt: JwtEmissorToken) {
  const app = express();
  const controle = new AutenticacaoControle(usuarios, new BcryptCifradorSenha(), jwt);

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });
  app.get('/health', verificarSaude);
  app.use(limitarRequisicoes(60));
  app.use(express.json());
  app.use('/auth', rotasAutenticacao(controle, jwt));
  app.use((_req, res) => {
    res.status(404).json({ statusCode: 404, message: 'Rota não encontrada.' });
  });
  app.use(tratarErroHttp);
  return app;
}
