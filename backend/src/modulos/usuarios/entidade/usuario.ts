import {
  ApenasAdministradorErro,
  AutoRemocaoErro,
  CadastroNaoPermitidoNoCanalErro,
  CanalNaoPermitidoErro,
  EmailJaCadastradoErro,
  UsuarioInativoErro,
} from './erros';
import { Canal, Perfil, PERFIS_COM_AUTOCADASTRO_POR_CANAL, PERFIS_PERMITIDOS_POR_CANAL } from './perfil';

/**
 * Atributos de E-USUÁRIO (Diagrama de Classes de Entidades):
 * nome, login (e-mail), senha (guardada só como hash), tipoUsuario (perfil) e id.
 * `ativo` implementa a remoção lógica do SD03; `telefone` pertence a E-CIDADÃO.
 */
export interface DadosUsuario {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: Perfil;
  ativo: boolean;
  criadoEm: Date;
  telefone?: string | null;
}

/** Visão da conta que pode sair do sistema. Nunca inclui o hash da senha. */
export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  telefone?: string;
}

/** Visão da conta na lista de usuários do administrador (UC03, E-USUÁRIO.buscarUsuario()). */
export interface UsuarioParaAdministracao extends UsuarioPublico {
  criadoEm: Date;
}

/**
 * ENTIDADE E-USUÁRIO (Diagrama de Classes de Entidades e Diagrama de Classes Geral).
 *
 * Classe-mãe de E-CIDADÃO, E-GESTOR e E-ADMINISTRADOR. Guarda os dados e as
 * regras comuns a qualquer conta. Não conhece banco, HTTP, bcrypt nem JWT.
 */
export abstract class Usuario {
  protected constructor(protected readonly dados: DadosUsuario) {}

  get id(): string {
    return this.dados.id;
  }

  get nome(): string {
    return this.dados.nome;
  }

  /** Atributo `login` de E-USUÁRIO. No sistema, o login é o e-mail. */
  get email(): string {
    return this.dados.email;
  }

  /** Atributo `tipoUsuario` de E-USUÁRIO. */
  get perfil(): Perfil {
    return this.dados.perfil;
  }

  /** SD01 1.1.1: getLoginSenha(). O controle compara a senha digitada com este hash. */
  get senhaHash(): string {
    return this.dados.senhaHash;
  }

  get ativo(): boolean {
    return this.dados.ativo;
  }

  /**
   * SD02, SD04 e SD17, mensagens 1.1.1.1 e 1.1.1.1.1:
   * listaLoginUsuarios = getListaLoginUsuarios() e
   * [if input(login) IN listaLoginUsuarios] bloqueiaContaRepetida().
   *
   * O controle consulta o repositório (getListaLoginUsuarios) e entrega o
   * resultado aqui; a decisão de bloquear é da entidade.
   */
  static bloqueiaContaRepetida(loginJaCadastrado: boolean): void {
    if (loginJaCadastrado) throw new EmailJaCadastradoErro();
  }

  /**
   * Tela de cadastro de cada canal: só os perfis de PERFIS_COM_AUTOCADASTRO_POR_CANAL
   * podem criar a própria conta. No painel, o cidadão é mandado para o app e o gestor
   * espera o administrador cadastrá-lo (SD02).
   */
  static garantirAutoCadastroNoCanal(perfil: Perfil, canal: Canal): void {
    if (!PERFIS_COM_AUTOCADASTRO_POR_CANAL[canal].includes(perfil)) {
      throw new CadastroNaoPermitidoNoCanalErro(perfil);
    }
  }

  /**
   * SD01 1.1.2 / 1.1.3: [if input(login,senha) IN RV-login] acesso()
   * senão acessoNegado(). Além da senha (conferida pelo controle), a conta
   * precisa estar ativa e o tipoUsuario precisa ser aceito no canal usado.
   */
  garantirAcessoAo(canal: Canal): void {
    if (!this.dados.ativo) throw new UsuarioInativoErro();
    if (!PERFIS_PERMITIDOS_POR_CANAL[canal].includes(this.dados.perfil)) {
      throw new CanalNaoPermitidoErro(canal, this.dados.perfil);
    }
  }

  /** SD01 (sessão): uma sessão aberta só continua válida enquanto a conta estiver ativa. */
  podeManterSessao(): boolean {
    return this.dados.ativo;
  }

  /**
   * SD02, SD03 e SD17: o ator destes diagramas é o Administrador, e a
   * entidade confirma que quem pediu a operação tem esse tipoUsuario.
   */
  garantirAdministrador(): void {
    if (this.dados.perfil !== Perfil.ADMINISTRADOR || !this.dados.ativo) {
      throw new ApenasAdministradorErro();
    }
  }

  /** SD07 1.1.1: editarUsuario(). Altera os dados comuns a qualquer conta. */
  editarUsuario(alteracoes: { nome?: string }): void {
    if (alteracoes.nome !== undefined) this.dados.nome = alteracoes.nome.trim();
  }

  /**
   * SD03 1.1.1.1.1: removerUsuario().
   * Remoção lógica: a conta é desativada (não apagada), preservando o
   * histórico das ocorrências ligadas a ela. Uma conta desativada não faz
   * mais login (garantirAcessoAo) nem mantém sessões abertas (podeManterSessao).
   */
  removerUsuario(idSolicitante: string): void {
    if (idSolicitante === this.dados.id) throw new AutoRemocaoErro();
    this.dados.ativo = false;
  }

  /** Visão pública da conta, sem o hash da senha. */
  paraPublico(): UsuarioPublico {
    const { id, nome, email, perfil } = this.dados;
    return { id, nome, email, perfil };
  }

  /** SD03 (VCP03 buscarUsuario()): como a conta aparece na lista de usuários do administrador. */
  paraAdministracao(): UsuarioParaAdministracao {
    const { telefone, criadoEm } = this.dados;
    return { ...this.paraPublico(), ...(telefone ? { telefone } : {}), criadoEm };
  }

  /** Cópia dos dados para o repositório gravar (infraestrutura). */
  paraPersistencia(): DadosUsuario {
    return { ...this.dados };
  }
}
