import { Cidadao } from '../entidade/cidadao';
import { ApenasCidadaoErro, UsuarioNaoEncontradoErro } from '../entidade/erros';
import { Usuario, UsuarioPublico } from '../entidade/usuario';
import { UsuarioRepositorio } from '../entidade/usuario.repositorio';
import { CifradorSenha } from './portas/cifrador-senha';

/** SD04 1: inserirCadastroCidadao(login, senha). Nome e telefone completam os atributos de E-CIDADÃO. */
export interface ComandoCadastroCidadao {
  nome: string;
  email: string;
  senha: string;
  telefone?: string | null;
}

/** SD07 1: editarInformacao(). `telefone: null` apaga o telefone. */
export interface ComandoEditarInformacao {
  idCidadao: string;
  nome?: string;
  telefone?: string | null;
}

/**
 * CONTROLE C-CIDADÃO (Diagrama de Classes Geral).
 *
 * Casos de uso: UC04 Cadastrar cidadão (SD04 / VCP04) e UC07 Editar
 * informações (SD07 / VCP07). Coordena F-CIDADÃO, E-USUÁRIO e E-CIDADÃO.
 */
export class CidadaoControle {
  constructor(
    private readonly usuarios: UsuarioRepositorio,
    private readonly cifrador: CifradorSenha,
  ) {}

  /**
   * SD04 – Cadastrar cidadão.
   * 1.1           processarCadastroCidadao(login, senha)   ← fronteira F-CIDADÃO
   * 1.1.1         definirCadastroCidadao()                 → E-USUÁRIO
   * 1.1.1.1       listaLoginUsuarios = getListaLoginUsuarios()
   * 1.1.1.1.1     [login IN lista] bloqueiaContaRepetida()
   * 1.1.1.1.2     [login NOT IN lista] cadastrarCidadao()
   * 1.1.1.1.2.1   registrarContaCidadao()                  → E-CIDADÃO
   * 1.1.1.1.2.2   cadastroCidadaoRealizado()               → devolve a conta criada
   */
  async processarCadastroCidadao(comando: ComandoCadastroCidadao): Promise<UsuarioPublico> {
    const email = comando.email.trim().toLowerCase();

    // 1.1.1.1 getListaLoginUsuarios → 1.1.1.1.1 bloqueiaContaRepetida
    Usuario.bloqueiaContaRepetida(await this.usuarios.existeLogin(email));

    // 1.1.1.1.2 cadastrarCidadao → 1.1.1.1.2.1 registrarContaCidadao
    const novo = Cidadao.registrarContaCidadao({
      nome: comando.nome,
      email,
      telefone: comando.telefone,
      senhaHash: await this.cifrador.cifrar(comando.senha),
    });
    const criado = await this.usuarios.criar(novo);

    // 1.1.1.1.2.2 cadastroCidadaoRealizado
    return criado.paraPublico();
  }

  /**
   * SD07 – Editar informações.
   * 1.1       editarInformacao()               ← fronteira F-CIDADÃO
   * 1.1.1     editarUsuario()                  → E-USUÁRIO (dados comuns: nome)
   * 1.1.1.1   editarInformacao(telefone)       → E-CIDADÃO (atributo próprio: telefone)
   */
  async editarInformacao(comando: ComandoEditarInformacao): Promise<UsuarioPublico> {
    const usuario = await this.usuarios.buscarPorId(comando.idCidadao);
    if (!usuario?.ativo) throw new UsuarioNaoEncontradoErro();

    // Ator do SD07 é o Cidadão: só E-CIDADÃO tem editarInformacao(telefone).
    if (!(usuario instanceof Cidadao)) throw new ApenasCidadaoErro();

    // 1.1.1 editarUsuario()
    usuario.editarUsuario({ nome: comando.nome });

    // 1.1.1.1 editarInformacao(telefone)
    if (comando.telefone !== undefined) usuario.editarInformacao(comando.telefone);

    await this.usuarios.salvar(usuario);
    return usuario.paraPublico();
  }
}
