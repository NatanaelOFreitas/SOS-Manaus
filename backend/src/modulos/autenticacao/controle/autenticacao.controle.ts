import { randomUUID } from 'node:crypto';
import { ApenasAdministradorErro, CredenciaisInvalidasErro, EmailJaCadastradoErro, SessaoInvalidaErro } from '../entidade/erros';
import { Canal, Perfil } from '../entidade/perfil';
import { UsuarioPublico } from '../entidade/usuario';
import { UsuarioRepositorio } from '../entidade/usuario.repositorio';
import { CifradorSenha } from './portas/cifrador-senha';
import { EmissorToken } from './portas/emissor-token';

export interface ComandoAutenticar {
  email: string;
  senha: string;
  canal: Canal;
}

export interface ResultadoAutenticacao {
  accessToken: string;
  usuario: UsuarioPublico;
}

export interface ComandoCadastroUsuario {
  nome: string;
  email: string;
  senha: string;
  telefone?: string;
}

/**
 * CONTROLE dos casos de uso UC01 (login), UC02 (cadastrar gestor) e UC04 (cadastrar cidadão).
 *
 * Coordena o fluxo: busca a entidade, confere a senha, aplica as regras da
 * entidade e emite o token. Não conhece HTTP (isso é da fronteira) nem
 * Prisma/bcrypt/JWT (isso é da infraestrutura, acessada pelas portas).
 */
export class AutenticacaoControle {
  /** Hash usado quando o e-mail não existe, para o tempo de resposta não denunciar isso. */
  private readonly hashFicticio: Promise<string>;

  constructor(
    private readonly usuarios: UsuarioRepositorio,
    private readonly cifrador: CifradorSenha,
    private readonly emissor: EmissorToken,
  ) {
    this.hashFicticio = this.cifrador.cifrar(randomUUID());
  }

  /** UC01: autentica, confere canal e emite a sessão. */
  async executar(comando: ComandoAutenticar): Promise<ResultadoAutenticacao> {
    const email = comando.email.trim().toLowerCase();
    const usuario = await this.usuarios.buscarPorEmail(email);

    const hash = usuario?.senhaHash ?? (await this.hashFicticio);
    const senhaConfere = await this.cifrador.comparar(comando.senha, hash);
    if (!usuario || !senhaConfere) {
      throw new CredenciaisInvalidasErro();
    }

    usuario.garantirAcessoAo(comando.canal); // regra da entidade

    const accessToken = await this.emissor.emitir({ sub: usuario.id, perfil: usuario.perfil });
    return { accessToken, usuario: usuario.paraPublico() };
  }

  /** UC01/UC02: carrega a sessão e confirma que a conta continua ativa. */
  async obterUsuarioLogado(id: string): Promise<UsuarioPublico> {
    const usuario = await this.usuarios.buscarPorId(id);
    if (!usuario?.podeManterSessao()) throw new SessaoInvalidaErro();
    return usuario.paraPublico();
  }

  /** UC04: cadastra uma conta de cidadão. */
  async cadastrarCidadao(comando: ComandoCadastroUsuario): Promise<UsuarioPublico> {
    return this.cadastrar(comando, Perfil.CIDADAO);
  }

  /** UC02: só um administrador autenticado pode cadastrar gestor. */
  async cadastrarGestor(comando: ComandoCadastroUsuario, solicitante: Perfil): Promise<UsuarioPublico> {
    if (solicitante !== Perfil.ADMINISTRADOR) throw new ApenasAdministradorErro();
    return this.cadastrar(comando, Perfil.GESTOR);
  }

  /** UC02/UC04: aplica o cadastro comum, sempre armazenando o hash da senha. */
  private async cadastrar(comando: ComandoCadastroUsuario, perfil: Perfil): Promise<UsuarioPublico> {
    const email = comando.email.trim().toLowerCase();
    if (await this.usuarios.buscarPorEmail(email)) throw new EmailJaCadastradoErro();

    const usuario = await this.usuarios.criar({
      nome: comando.nome.trim(),
      email,
      telefone: comando.telefone?.trim(),
      senhaHash: await this.cifrador.cifrar(comando.senha),
      perfil,
    });
    return usuario.paraPublico();
  }
}
