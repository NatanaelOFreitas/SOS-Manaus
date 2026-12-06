import { randomUUID } from 'node:crypto';
import {
  ConfirmacaoNecessariaErro,
  CredenciaisInvalidasErro,
  SessaoInvalidaErro,
  UsuarioNaoEncontradoErro,
} from '../entidade/erros';
import { Canal, Perfil } from '../entidade/perfil';
import { UsuarioParaAdministracao, UsuarioPublico } from '../entidade/usuario';
import { FiltroUsuarios, UsuarioRepositorio } from '../entidade/usuario.repositorio';
import { CifradorSenha } from './portas/cifrador-senha';
import { EmissorToken } from './portas/emissor-token';

/** SD01 1.1: inserirDadosLogin(login, senha). O canal identifica de qual cliente veio o login. */
export interface ComandoLogin {
  email: string;
  senha: string;
  canal: Canal;
}

/** SD01 1.1.2: acesso(). Resultado entregue à fronteira quando o login é aceito. */
export interface ResultadoLogin {
  accessToken: string;
  usuario: UsuarioPublico;
}

/** Usuário identificado pelo token, usado pelas fronteiras que exigem login. */
export interface Sessao {
  idUsuario: string;
  perfil: Perfil;
}

/** SD03 1.1 deletarUsuario(login) + 1.1.1.1 confirmarDelete(confirmacao). */
export interface ComandoRemoverUsuario {
  idSolicitante: string;
  idUsuario: string;
  confirmacao: boolean;
}

/**
 * CONTROLE C-USUÁRIO (Diagrama de Classes Geral).
 *
 * Casos de uso: UC01 Login (SD01 / VCP01) e UC03 Remover usuário (SD03 / VCP03).
 * Também valida a sessão que os outros controles usam para saber quem está logado.
 *
 * Coordena o fluxo entre a fronteira F-USUÁRIO e a entidade E-USUÁRIO. Não
 * conhece HTTP (fronteira) nem Prisma/bcrypt/JWT (infraestrutura, pelas portas).
 */
export class UsuarioControle {
  /** Hash usado quando o login não existe, para o tempo de resposta não denunciar isso. */
  private readonly hashFicticio: Promise<string>;

  constructor(
    private readonly usuarios: UsuarioRepositorio,
    private readonly cifrador: CifradorSenha,
    private readonly tokens: EmissorToken,
  ) {
    this.hashFicticio = this.cifrador.cifrar(randomUUID());
  }

  /**
   * SD01 – Login.
   * 1.1     inserirDadosLogin(login, senha)          ← chamado pela fronteira F-USUÁRIO
   * 1.1.1   RV-login = getLoginSenha(login, senha, tipoUsuario) → E-USUÁRIO (via repositório)
   * 1.1.2   [login e senha conferem] acesso()        → devolve o token de sessão
   * 1.1.3   [não conferem] acessoNegado("Negado, tente novamente")
   */
  async inserirDadosLogin(comando: ComandoLogin): Promise<ResultadoLogin> {
    const email = comando.email.trim().toLowerCase();

    // 1.1.1 getLoginSenha
    const usuario = await this.usuarios.buscarPorEmail(email);
    const hash = usuario?.senhaHash ?? (await this.hashFicticio);
    const senhaConfere = await this.cifrador.comparar(comando.senha, hash);

    // 1.1.3 acessoNegado
    if (!usuario || !senhaConfere) throw new CredenciaisInvalidasErro();

    // 1.1.2 / 1.1.3: regra da entidade (conta ativa e tipoUsuario aceito no canal)
    usuario.garantirAcessoAo(comando.canal);

    // 1.1.2 acesso()
    const accessToken = await this.tokens.emitir({ sub: usuario.id, perfil: usuario.perfil });
    return { accessToken, usuario: usuario.paraPublico() };
  }

  /**
   * SD01 (sessão após o acesso): confere o token e se a conta continua ativa.
   * Usado pelas fronteiras de todos os casos de uso que exigem login.
   */
  async validarSessao(token: string): Promise<Sessao> {
    const dados = await this.tokens.verificar(token);
    const usuario = await this.usuarios.buscarPorId(dados.sub);
    if (!usuario?.podeManterSessao()) throw new SessaoInvalidaErro();
    return { idUsuario: usuario.id, perfil: usuario.perfil };
  }

  /** SD01: devolve os dados da conta logada (o app usa para restaurar a sessão). */
  async obterUsuarioLogado(idUsuario: string): Promise<UsuarioPublico> {
    const usuario = await this.usuarios.buscarPorId(idUsuario);
    if (!usuario?.podeManterSessao()) throw new SessaoInvalidaErro();
    return usuario.paraPublico();
  }

  /**
   * SD03 / VCP03 – E-USUÁRIO.buscarUsuario(): antes do 1: deletarLoginSenha(login, senha),
   * o administrador precisa encontrar a conta. Esta lista alimenta a tela "Usuários" do painel.
   * Só o Administrador (ator do SD03) pode listar as contas.
   */
  async buscarUsuarios(idSolicitante: string, filtro: FiltroUsuarios): Promise<UsuarioParaAdministracao[]> {
    const solicitante = await this.usuarios.buscarPorId(idSolicitante);
    if (!solicitante) throw new SessaoInvalidaErro();
    solicitante.garantirAdministrador();
    const contas = await this.usuarios.listar(filtro); // buscarUsuario()
    return contas.map((conta) => conta.paraAdministracao());
  }

  /**
   * SD03 – Remover usuário (ator: Administrador).
   * 1.1         deletarUsuario(login)                 ← chamado pela fronteira F-USUÁRIO
   * 1.1.1       solicitarDelete(confirmacao)          → sem confirmação, pede para confirmar
   * 1.1.1.1     [confirmacao] confirmarDelete(confirmacao)
   * 1.1.1.1.1   removerUsuario()                      → E-USUÁRIO (desativa a conta)
   * 1.1.1.1.2   mensagemDelete()                      → a fronteira responde com sucesso
   */
  async deletarUsuario(comando: ComandoRemoverUsuario): Promise<void> {
    // Ator do SD03 é o Administrador: regra conferida na entidade de quem pediu.
    const solicitante = await this.usuarios.buscarPorId(comando.idSolicitante);
    if (!solicitante) throw new SessaoInvalidaErro();
    solicitante.garantirAdministrador();

    // 1.1 deletarUsuario(login): localiza a conta (E-USUÁRIO.buscarUsuario)
    const alvo = await this.usuarios.buscarPorId(comando.idUsuario);
    if (!alvo?.ativo) throw new UsuarioNaoEncontradoErro();

    // 1.1.1 solicitarDelete(confirmacao): sem confirmação, nada é removido
    if (!comando.confirmacao) throw new ConfirmacaoNecessariaErro();

    // 1.1.1.1 confirmarDelete → 1.1.1.1.1 removerUsuario()
    alvo.removerUsuario(solicitante.id);
    await this.usuarios.salvar(alvo);
    // 1.1.1.1.2 mensagemDelete(): a fronteira responde 200 com a mensagem
  }
}
