import type { ErrorRequestHandler } from 'express';
import { ErroDominio } from '../entidade/erro-dominio';

const statusPorCodigo: Record<string, number> = {
  CREDENCIAIS_INVALIDAS: 401,
  SESSAO_INVALIDA: 401,
  USUARIO_INATIVO: 403,
  CANAL_NAO_PERMITIDO: 403,
  APENAS_ADMINISTRADOR: 403,
  EMAIL_JA_CADASTRADO: 409,
};

/** FRONTEIRA: traduz erros de domínio e da leitura do JSON em respostas HTTP. */
export const tratarErroHttp: ErrorRequestHandler = (erro, _req, res, next) => {
  if (res.headersSent) return next(erro);
  if (erro instanceof ErroDominio) {
    const status = statusPorCodigo[erro.codigo] ?? 422;
    res.status(status).json({ statusCode: status, codigo: erro.codigo, message: erro.message });
    return;
  }
  if (erro?.status === 400 || erro?.status === 413 || erro?.status === 415) {
    res.status(erro.status).json({ statusCode: erro.status, message: 'Corpo da requisição inválido.' });
    return;
  }
  console.error(erro);
  res.status(500).json({ statusCode: 500, message: 'Erro interno do servidor.' });
};
