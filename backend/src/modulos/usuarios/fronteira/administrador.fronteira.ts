import { Router } from 'express';
import { AdministradorControle } from '../controle/administrador.controle';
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
 *
 * O tipoUsuario não vem no corpo: ele é definido pela rota (e pelo controle),
 * para ninguém conseguir escolher o próprio perfil.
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

  return rotas;
}
