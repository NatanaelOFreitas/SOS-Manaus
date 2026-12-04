import type { RequestHandler, Response } from 'express';
import { Sessao, UsuarioControle } from '../controle/usuario.controle';
import { SessaoInvalidaErro } from '../entidade/erros';

/**
 * FRONTEIRA: exige um usuário logado (sessão aberta no SD01).
 *
 * Os atores de SD02, SD03, SD07 e SD17 já estão logados. Esta função lê o
 * token do cabeçalho `Authorization: Bearer ...` e pede ao C-USUÁRIO que
 * confirme a sessão. Quem pode fazer cada operação é decidido depois, pelas entidades.
 */
export function exigirSessao(usuarioControle: UsuarioControle): RequestHandler {
  return async (req, res, next) => {
    const token = req.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) throw new SessaoInvalidaErro();
    res.locals.sessao = await usuarioControle.validarSessao(token);
    next();
  };
}

/** Lê a sessão gravada por exigirSessao(). */
export function sessaoDe(res: Response): Sessao {
  return res.locals.sessao as Sessao;
}
