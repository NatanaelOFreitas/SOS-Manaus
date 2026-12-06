import { createHash, timingSafeEqual } from 'node:crypto';
import { Administrador } from '../entidade/administrador';
import { CodigoCadastroInvalidoErro, SessaoInvalidaErro } from '../entidade/erros';
import { Gestor } from '../entidade/gestor';
import { Canal, Perfil } from '../entidade/perfil';
import { Usuario, UsuarioPublico } from '../entidade/usuario';
import { UsuarioRepositorio } from '../entidade/usuario.repositorio';
import { CifradorSenha } from './portas/cifrador-senha';
import { EmissorToken } from './portas/emissor-token';
import type { ResultadoLogin } from './usuario.controle';

/** SD02 1 / SD17 1: inserirCadastroGestor / inserirCadastroAdministrador(login, senha, tipoUsuario). */
export interface ComandoCadastroPorAdministrador {
  idSolicitante: string;
  nome: string;
  email: string;
  senha: string;
}

/**
 * Tela de cadastro do painel web: a pessoa escolhe o perfil e cria a própria conta.
 * Só o administrador consegue (SD17 sem um administrador logado), e para isso
 * precisa do código de acesso da prefeitura (variável ADMIN_CODIGO_CADASTRO da API).
 */
export interface ComandoAutoCadastroPainel {
  nome: string;
  email: string;
  senha: string;
  perfil: Perfil;
  codigoAcesso?: string;
}

/**
 * CONTROLE C-ADMINISTRADOR (Diagrama de Classes Geral).
 *
 * Casos de uso: UC02 Cadastrar gestor (SD02 / VCP02) e UC17 Cadastrar
 * administrador (SD17 / VCP17). Coordena F-ADMINISTRADOR, E-USUÁRIO,
 * E-GESTOR e E-ADMINISTRADOR.
 *
 * O primeiro administrador do sistema não tem quem o cadastre: ele é criado
 * pelo seed (prisma/seed.ts). A partir dele, novos administradores entram pelo UC17.
 */
export class AdministradorControle {
  constructor(
    private readonly usuarios: UsuarioRepositorio,
    private readonly cifrador: CifradorSenha,
    /** Abre a sessão logo após o autocadastro (mesma sessão do SD01 1.1.2 acesso()). */
    private readonly tokens?: EmissorToken,
    /** Código de acesso da prefeitura exigido no autocadastro. Sem ele, o autocadastro fica desligado. */
    private readonly codigoCadastroAdministrador?: string,
  ) {}

  /**
   * SD02 – Cadastrar gestor.
   * 1.1           processaCadastroGestor(login, senha, tipoUsuario)   ← fronteira F-ADMINISTRADOR
   * 1.1.1         definirCadastroGestor(...)                          → E-USUÁRIO
   * 1.1.1.1       listaLoginUsuarios = getListaLoginUsuarios()
   * 1.1.1.1.1     [login IN lista] bloqueiaContaRepetida()
   * 1.1.1.1.2     [login NOT IN lista] cadastrarGestor()
   * 1.1.1.1.2.1   registrarContaGestor()                              → E-GESTOR
   * 1.1.1.1.2.2   cadastroRealizado()                                 → devolve a conta criada
   */
  async processaCadastroGestor(comando: ComandoCadastroPorAdministrador): Promise<UsuarioPublico> {
    await this.garantirSolicitanteAdministrador(comando.idSolicitante);
    const email = comando.email.trim().toLowerCase();

    // 1.1.1.1 getListaLoginUsuarios → 1.1.1.1.1 bloqueiaContaRepetida
    Usuario.bloqueiaContaRepetida(await this.usuarios.existeLogin(email));

    // 1.1.1.1.2 cadastrarGestor → 1.1.1.1.2.1 registrarContaGestor
    const novo = Gestor.registrarContaGestor({
      nome: comando.nome,
      email,
      senhaHash: await this.cifrador.cifrar(comando.senha),
    });
    const criado = await this.usuarios.criar(novo);

    // 1.1.1.1.2.2 cadastroRealizado
    return criado.paraPublico();
  }

  /**
   * SD17 – Cadastrar administrador.
   * 1.1           precessaCadastroAdministrador(...) [sic no diagrama] ← fronteira F-ADMINISTRADOR
   * 1.1.1         definirCadastroAdministrador(...)                         → E-USUÁRIO
   * 1.1.1.1       listaLoginUsuarios = getListaLoginUsuarios()
   * 1.1.1.1.1     [login IN lista] bloqueiaContaRepetida()
   * 1.1.1.1.2     [login NOT IN lista] cadastrarAdministrador()
   * 1.1.1.1.2.1   registrarContaAdministrador(login, senha, tipoUsuario)    → E-ADMINISTRADOR
   * 1.1.1.1.2.2   cadastroRealizado()
   */
  async processaCadastroAdministrador(comando: ComandoCadastroPorAdministrador): Promise<UsuarioPublico> {
    await this.garantirSolicitanteAdministrador(comando.idSolicitante);
    return this.definirCadastroAdministrador(comando);
  }

  /**
   * Tela de cadastro do painel web (SD17 feito pelo próprio administrador).
   *
   * Regras:
   * - perfil CIDADÃO → recusado, o cidadão se cadastra pelo app (SD04);
   * - perfil GESTOR → recusado, o gestor é cadastrado por um administrador (SD02);
   * - perfil ADMINISTRADOR → precisa do código de acesso da prefeitura; então segue
   *   o mesmo fluxo do SD17 (1.1.1 definirCadastroAdministrador ... 1.1.1.1.2.2 cadastroRealizado)
   *   e já abre a sessão (SD01 1.1.2 acesso()), levando direto à tela do administrador.
   */
  async processaAutoCadastroPainel(comando: ComandoAutoCadastroPainel): Promise<ResultadoLogin> {
    // Regra da entidade: quem pode se cadastrar sozinho no painel
    Usuario.garantirAutoCadastroNoCanal(comando.perfil, Canal.PAINEL_PREFEITURA);
    this.conferirCodigoAcesso(comando.codigoAcesso);
    if (!this.tokens) throw new Error('AdministradorControle sem EmissorToken: não dá para abrir a sessão.');

    const usuario = await this.definirCadastroAdministrador(comando);
    // SD01 1.1.2 acesso(): o administrador entra direto no painel
    const accessToken = await this.tokens.emitir({ sub: usuario.id, perfil: usuario.perfil });
    return { accessToken, usuario };
  }

  /** SD17 1.1.1 definirCadastroAdministrador(login, senha, tipoUsuario) até 1.1.1.1.2.2 cadastroRealizado(). */
  private async definirCadastroAdministrador(comando: { nome: string; email: string; senha: string }): Promise<UsuarioPublico> {
    const email = comando.email.trim().toLowerCase();

    // 1.1.1.1 getListaLoginUsuarios → 1.1.1.1.1 bloqueiaContaRepetida
    Usuario.bloqueiaContaRepetida(await this.usuarios.existeLogin(email));

    // 1.1.1.1.2 cadastrarAdministrador → 1.1.1.1.2.1 registrarContaAdministrador
    const novo = Administrador.registrarContaAdministrador({
      nome: comando.nome,
      email,
      senhaHash: await this.cifrador.cifrar(comando.senha),
    });
    const criado = await this.usuarios.criar(novo);

    // 1.1.1.1.2.2 cadastroRealizado
    return criado.paraPublico();
  }

  /** Compara o código digitado com o configurado sem vazar, pelo tempo de resposta, quanto dele acertou. */
  private conferirCodigoAcesso(codigoDigitado?: string): void {
    const esperado = this.codigoCadastroAdministrador?.trim();
    if (!esperado) throw new CodigoCadastroInvalidoErro(false);
    const resumo = (texto: string) => createHash('sha256').update(texto).digest();
    if (!codigoDigitado || !timingSafeEqual(resumo(codigoDigitado.trim()), resumo(esperado))) {
      throw new CodigoCadastroInvalidoErro();
    }
  }

  /** SD02 e SD17: o ator é o Administrador; a regra fica na entidade de quem pediu. */
  private async garantirSolicitanteAdministrador(idSolicitante: string): Promise<void> {
    const solicitante = await this.usuarios.buscarPorId(idSolicitante);
    if (!solicitante) throw new SessaoInvalidaErro();
    solicitante.garantirAdministrador();
  }
}
