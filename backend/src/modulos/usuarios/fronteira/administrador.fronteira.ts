import { Router } from 'express';
import { limitarRequisicoes } from '../../../compartilhado/fronteira/limitar-requisicoes';
import { AdministradorControle } from '../controle/administrador.controle';
import { ehPerfil } from '../entidade/perfil';
import { UsuarioControle } from '../controle/usuario.controle';
import { exigirSessao, sessaoDe } from './sessao';
import { lerCorpo, lerEmail, lerNome, lerSenha } from './validacao';

/**
 * FRONTEIRA F-ADMINISTRADOR (Diagrama de Classes Geral).
 *
 * Casos de uso: UC02 Cadastrar gestor (SD02 / VCP02) e UC17 Cadastrar
 * administrador (SD17 / VCP17). As duas rotas exigem um administrador logado.
 *
 * | Rota                   | Diagrama                                                  |
 * |------------------------|-----------------------------------------------------------|
 * | POST /gestores         | SD02 1: inserirCadastroGestor(login, senha, tipoUsuario)  |
 * | POST /administradores  | SD17 1: inserirCadastroAdministrador(login, senha, tipoUsuario) |
 * | POST /auth/cadastro-painel | SD17 1: inserirCadastroAdministrador(...) pela tela de cadastro do painel (público) |
 *
 * Em /gestores e /administradores o tipoUsuario não vem no corpo: ele é definido
 * pela rota (e pelo controle). Em /auth/cadastro-painel o perfil vem no corpo só
 * para a entidade recusar cidadão e gestor com a mensagem certa.
 */
export function fronteiraAdministrador(controle: AdministradorControle, usuarioControle: UsuarioControle): Router {
  const rotas = Router();
  rotas.use(['/gestores', '/administradores'], exigirSessao(usuarioControle));

  /** Lê login, senha e nome. Telefone não é aceito: no diagrama ele é só de E-CIDADÃO. */
  function lerCadastro(corpo: unknown) {
    const dados = lerCorpo(corpo, ['nome', 'email', 'senha']);
    const nome = lerNome(dados?.nome);
    const email = lerEmail(dados?.email);
    const senha = lerSenha(dados?.senha);
    return nome && email && senha ? { nome, email, senha } : null;
  }

  /**
   * SD02 – 1: inserirCadastroGestor → 1.1 processaCadastroGestor.
   * 201 = 1.1.1.1.2.2.1 mensagemCadastroRealizado("cadastro realizado com sucesso");
   * 409 = 1.1.1.1.1 bloqueiaContaRepetida().
   */
  rotas.post('/gestores', async (req, res) => {
    const cadastro = lerCadastro(req.body);
    if (!cadastro) {
      res.status(400).json({ statusCode: 400, message: 'Informe nome, e-mail e senha válidos.' });
      return;
    }
    const usuario = await controle.processaCadastroGestor({ ...cadastro, idSolicitante: sessaoDe(res).idUsuario });
    res.status(201).json({ message: 'Cadastro realizado com sucesso.', usuario });
  });

  /**
   * SD17 – 1: inserirCadastroAdministrador → 1.1 processaCadastroAdministrador.
   * 201 = 1.1.1.1.2.2.1 mensagemCadastroRealizado("cadastro realizado com sucesso");
   * 409 = 1.1.1.1.1 bloqueiaContaRepetida().
   */
  rotas.post('/administradores', async (req, res) => {
    const cadastro = lerCadastro(req.body);
    if (!cadastro) {
      res.status(400).json({ statusCode: 400, message: 'Informe nome, e-mail e senha válidos.' });
      return;
    }
    const usuario = await controle.processaCadastroAdministrador({ ...cadastro, idSolicitante: sessaoDe(res).idUsuario });
    res.status(201).json({ message: 'Cadastro realizado com sucesso.', usuario });
  });

  /**
   * Tela de cadastro do painel web (pública).
   * SD17 – 1: inserirCadastroAdministrador(login, senha, tipoUsuario) sem administrador logado,
   * com o código de acesso da prefeitura. Corpo: { nome, email, senha, perfil, codigoAcesso }.
   * 201 = cadastroRealizado + acesso() (devolve o token, como o login);
   * 403 CADASTRO_NAO_PERMITIDO_NO_CANAL = cidadão (vai para o app) ou gestor (cadastrado no SD02);
   * 403 CODIGO_CADASTRO_INVALIDO; 409 = 1.1.1.1.1 bloqueiaContaRepetida().
   */
  rotas.post('/auth/cadastro-painel', limitarRequisicoes(5), async (req, res) => {
    const dados = lerCorpo(req.body, ['nome', 'email', 'senha', 'perfil', 'codigoAcesso']);
    if (!dados || !ehPerfil(dados.perfil)) {
      res.status(400).json({ statusCode: 400, message: 'Escolha o tipo de conta: CIDADAO, GESTOR ou ADMINISTRADOR.' });
      return;
    }
    const perfil = dados.perfil;
    const nome = lerNome(dados.nome);
    const email = lerEmail(dados.email);
    const senha = lerSenha(dados.senha);
    const codigoAcesso = typeof dados.codigoAcesso === 'string' ? dados.codigoAcesso : undefined;
    // Cidadão e gestor são recusados pela entidade antes de olhar os outros campos.
    if (perfil === 'ADMINISTRADOR' && !(nome && email && senha)) {
      res.status(400).json({ statusCode: 400, message: 'Informe nome, e-mail e senha (mínimo 6 caracteres) válidos.' });
      return;
    }
    const sessao = await controle.processaAutoCadastroPainel({
      nome: nome ?? '',
      email: email ?? '',
      senha: senha ?? '',
      perfil,
      codigoAcesso,
    });
    res.status(201).json(sessao);
  });

  return rotas;
}
