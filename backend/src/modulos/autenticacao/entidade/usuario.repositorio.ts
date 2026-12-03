import { Perfil } from './perfil';
import { Usuario } from './usuario';

export interface NovoUsuario {
  nome: string;
  email: string;
  telefone?: string;
  senhaHash: string;
  perfil: Perfil;
}

/**
 * Contrato de persistência da entidade Usuario.
 *
 * Fica na camada de entidade porque descreve COMO as entidades são obtidas,
 * sem dizer com qual tecnologia. A implementação com Prisma está em
 * `infraestrutura/prisma-usuario.repositorio.ts` (inversão de dependência).
 */
export abstract class UsuarioRepositorio {
  /** UC01/UC02/UC04: localiza conta por login para autenticar ou validar duplicidade. */
  abstract buscarPorEmail(email: string): Promise<Usuario | null>;
  /** UC01: recupera a entidade dona do token para validar a sessão. */
  abstract buscarPorId(id: string): Promise<Usuario | null>;
  /** UC02/UC04: grava uma entidade de usuário sem expor a tecnologia de persistência. */
  abstract criar(dados: NovoUsuario): Promise<Usuario>;
}
