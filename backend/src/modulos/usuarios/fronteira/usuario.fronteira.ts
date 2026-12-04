import { Router } from 'express';
import { limitarRequisicoes } from '../../../compartilhado/fronteira/limitar-requisicoes';
import { UsuarioControle } from '../controle/usuario.controle';
import { Canal } from '../entidade/perfil';
import { exigirSessao, sessaoDe } from './sessao';
import { lerCorpo, lerEmail, lerSenha } from './validacao';

/**
 * FRONTEIRA F-USUÁRIO (Diagrama de Classes Geral).
 *
 * Casos de uso: UC01 Login (SD01 / VCP01) e UC03 Remover usuário (SD03 / VCP03).
 *
 * | Rota                   | Diagrama                                   |
 * |------------------------|--------------------------------------------|
 * | POST   /auth/login     | SD01 1: acesso(login, senha)               |
 * | GET    /auth/me        | SD01 (restaurar a sessão no cliente)       |
 * | DELETE /usuarios/:id   | SD03 1: deletarLoginSenha / 1.1.1.1 confirmarDelete |
 */
export function fronteiraUsuario(controle: UsuarioControle): Router {
  const rotas = Router();
  const comSessao = exigirSessao(controle);

  /**
   * SD01 – 1: acesso(login, senha) → 1.1 inserirDadosLogin(login, senha).
   * Respostas: 200 = 1.1.2 acesso(); 401/403 = 1.1.3 acessoNegado().
   * Limite de 5 tentativas por minuto por IP (RNF03).
   */
  rotas.post('/auth/login', limitarRequisicoes(5), async (req, res) => {
    const corpo = lerCorpo(req.body, ['email', 'senha', 'canal']);
    const email = lerEmail(corpo?.email);
    const senha = lerSenha(corpo?.senha);
    const canal = corpo?.canal;
    if (!email || !senha || (canal !== Canal.APP_CIDADAO && canal !== Canal.PAINEL_PREFEITURA)) {
      res.status(400).json({ statusCode: 400, message: 'Informe e-mail, senha e canal válidos.' });
      return;
    }
    res.json(await controle.inserirDadosLogin({ email, senha, canal }));
  });

  /** SD01: devolve a conta da sessão para o cliente restaurar o login. */
  rotas.get('/auth/me', comSessao, async (_req, res) => {
    res.json(await controle.obterUsuarioLogado(sessaoDe(res).idUsuario));
  });

  /**
   * SD03 – Remover usuário (ator: Administrador).
   * 1      deletarLoginSenha(login, senha) → 1.1 deletarUsuario(login)
   * 1.1.1  solicitarDelete(confirmacao): sem `?confirmacao=true` a resposta é 428 pedindo confirmação.
   * 1.1.1.1 confirmarDelete(confirmacao): com `?confirmacao=true` a conta é desativada.
   * 1.1.1.1.2 mensagemDelete(): resposta 200 com a mensagem.
   */
  rotas.delete('/usuarios/:id', comSessao, async (req, res) => {
    await controle.deletarUsuario({
      idSolicitante: sessaoDe(res).idUsuario,
      idUsuario: String(req.params.id),
      confirmacao: req.query.confirmacao === 'true',
    });
    res.json({ message: 'Usuário removido com sucesso.' });
  });

  return rotas;
}
