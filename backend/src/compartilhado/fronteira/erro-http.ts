import type { ErrorRequestHandler } from 'express';
import { ErroDominio } from '../entidade/erro-dominio';

/**
 * Status HTTP de cada erro de domínio. Os comentários indicam a mensagem de
 * retorno dos diagramas de sequência que cada código representa.
 */
const statusPorCodigo: Record<string, number> = {
  CREDENCIAIS_INVALIDAS: 401, // SD01 1.1.3 acessoNegado()
  SESSAO_INVALIDA: 401, // SD01: sessão ausente, vencida ou de conta removida
  USUARIO_INATIVO: 403, // SD01 1.1.3 acessoNegado() para conta removida no SD03
  CANAL_NAO_PERMITIDO: 403, // SD01 1.1.3 acessoNegado() para tipoUsuario fora do canal
  CADASTRO_NAO_PERMITIDO_NO_CANAL: 403, // cadastro do painel: cidadão (vai para o app) ou gestor (SD02)
  CODIGO_CADASTRO_INVALIDO: 403, // SD17 pelo painel: código de acesso da prefeitura errado/desligado
  APENAS_ADMINISTRADOR: 403, // SD02, SD03 e SD17: ator Administrador
  APENAS_CIDADAO: 403, // SD07: ator Cidadão
  USUARIO_NAO_ENCONTRADO: 404, // SD03 1.1 deletarUsuario(login) / SD07
  EMAIL_JA_CADASTRADO: 409, // SD02/SD04/SD17 1.1.1.1.1 bloqueiaContaRepetida()
  AUTO_REMOCAO: 409, // SD03: administrador tentando remover a própria conta
  CONFIRMACAO_NECESSARIA: 428, // SD03 1.1.1 solicitarDelete(confirmacao)
  TELEFONE_INVALIDO: 422, // SD04 / SD07 1.1.1.1 editarInformacao(telefone)

  // E-OCORRÊNCIA
  OCORRENCIA_DUPLICADA: 409, // SD08 1.1.1.2.1.1 mensagemOcorrenciaDuplicada()
  OCORRENCIA_NAO_ENCONTRADA: 404, // SD09, SD13, SD14, SD16: protocolo/ocorrência inexistente
  TRANSICAO_STATUS_INVALIDA: 409, // SD13: mudança fora do Diagrama de Estados – Ocorrência
  ACESSO_OCORRENCIA_NEGADO: 403, // ator indevido para o caso de uso
  FOTO_INVALIDA: 422, // SD08 / RN02
  LOCAL_INVALIDO: 422, // SD08 / RN02 / RFC_02
  DESCRICAO_INVALIDA: 422, // SD08 / RN02
  AVALIACAO_NAO_PERMITIDA: 409, // SD06 / RN04: ocorrência ainda não Resolvida
  OCORRENCIA_JA_AVALIADA: 409, // SD06: uma avaliação por ocorrência
  COMENTARIO_INVALIDO: 422, // SD06 1.1.1.1 registrarSatisfacao()
  NOTIFICACAO_NAO_ENCONTRADA: 404, // SD10
};

/** FRONTEIRA: traduz erros de domínio e da leitura do JSON em respostas HTTP. */
export const tratarErroHttp: ErrorRequestHandler = (erro, _req, res, next) => {
  if (res.headersSent) return next(erro);
  if (erro instanceof ErroDominio) {
    const status = statusPorCodigo[erro.codigo] ?? 422;
    // SD08: a duplicada informa o protocolo existente, para o app oferecer o acompanhamento.
    const extra = 'protocoloExistente' in erro ? { protocoloExistente: erro.protocoloExistente } : {};
    res.status(status).json({ statusCode: status, codigo: erro.codigo, message: erro.message, ...extra });
    return;
  }
  if (erro?.status === 404 && erro?.expose) {
    // Arquivo inexistente em /fotos
    res.status(404).json({ statusCode: 404, message: 'Arquivo não encontrado.' });
    return;
  }
  if (erro?.status === 413) {
    res.status(413).json({ statusCode: 413, message: 'Corpo da requisição grande demais (foto acima de 5 MB?).' });
    return;
  }
  if (erro?.status === 400 || erro?.status === 415) {
    res.status(erro.status).json({ statusCode: erro.status, message: 'Corpo da requisição inválido.' });
    return;
  }
  if (erro?.expose && erro.status >= 400 && erro.status < 500) {
    // Outros erros de requisição das bibliotecas (ex.: caminho inválido em /fotos)
    res.status(erro.status).json({ statusCode: erro.status, message: 'Requisição inválida.' });
    return;
  }
  console.error(erro);
  res.status(500).json({ statusCode: 500, message: 'Erro interno do servidor.' });
};
