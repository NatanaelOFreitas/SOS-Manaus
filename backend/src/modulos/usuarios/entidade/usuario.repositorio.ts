import { Perfil } from './perfil';
import { Usuario } from './usuario';

/** Dados de uma conta nova, montados por registrarConta*() das especializações. */
export interface NovoUsuario {
  nome: string;
  email: string;
  senhaHash: string;
  perfil: Perfil;
  telefone?: string | null;
}

/**
 * Contrato de persistência de E-USUÁRIO.
 *
 * Fica na camada de entidade porque descreve COMO as entidades são obtidas e
 * gravadas, sem dizer com qual tecnologia. A implementação com Prisma está em
 * `infraestrutura/prisma-usuario.repositorio.ts` (inversão de dependência).
 */
export abstract class UsuarioRepositorio {
  /** SD01 1.1.1: getLoginSenha(login, senha, tipoUsuario). Busca a conta pelo login (e-mail). */
  abstract buscarPorEmail(email: string): Promise<Usuario | null>;

  /** E-USUÁRIO.buscarUsuario(): usada no SD03 (remover) e no SD07 (editar), e para validar a sessão. */
  abstract buscarPorId(id: string): Promise<Usuario | null>;

  /**
   * SD02, SD04 e SD17, mensagem 1.1.1.1: getListaLoginUsuarios().
   * Em vez de carregar todos os logins, pergunta direto se o login já existe.
   */
  abstract existeLogin(email: string): Promise<boolean>;

  /** SD02/SD04/SD17, mensagem 1.1.1.1.2.1: grava a conta montada por registrarConta*(). */
  abstract criar(dados: NovoUsuario): Promise<Usuario>;

  /** SD03 1.1.1.1.1 (removerUsuario) e SD07 1.1.1 (editarUsuario): grava as alterações da entidade. */
  abstract salvar(usuario: Usuario): Promise<void>;
}
