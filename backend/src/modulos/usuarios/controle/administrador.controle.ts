import { Administrador } from '../entidade/administrador';
import { SessaoInvalidaErro } from '../entidade/erros';
import { Gestor } from '../entidade/gestor';
import { Usuario, UsuarioPublico } from '../entidade/usuario';
import { UsuarioRepositorio } from '../entidade/usuario.repositorio';
import { CifradorSenha } from './portas/cifrador-senha';

/** SD02 1 / SD17 1: inserirCadastroGestor / inserirCadastroAdministrador(login, senha, tipoUsuario). */
export interface ComandoCadastroPorAdministrador {
  idSolicitante: string;
  nome: string;
  email: string;
  senha: string;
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

  /** SD02 e SD17: o ator é o Administrador; a regra fica na entidade de quem pediu. */
  private async garantirSolicitanteAdministrador(idSolicitante: string): Promise<void> {
    const solicitante = await this.usuarios.buscarPorId(idSolicitante);
    if (!solicitante) throw new SessaoInvalidaErro();
    solicitante.garantirAdministrador();
  }
}
