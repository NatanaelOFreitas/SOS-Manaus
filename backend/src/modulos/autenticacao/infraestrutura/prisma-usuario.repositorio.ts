import { PrismaClient, Usuario as UsuarioPrisma } from '@prisma/client';
import { EmailJaCadastradoErro } from '../entidade/erros';
import { Perfil } from '../entidade/perfil';
import { Usuario } from '../entidade/usuario';
import { NovoUsuario, UsuarioRepositorio } from '../entidade/usuario.repositorio';

/** INFRAESTRUTURA: implementa o repositório da entidade usando Prisma + PostgreSQL. */
export class PrismaUsuarioRepositorio extends UsuarioRepositorio {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  /** UC01/UC02/UC04: busca a conta pelo e-mail no PostgreSQL. */
  async buscarPorEmail(email: string): Promise<Usuario | null> {
    const linha = await this.prisma.usuario.findUnique({ where: { email: email.toLowerCase() } });
    return linha ? this.paraEntidade(linha) : null;
  }

  /** UC01: carrega a conta associada ao identificador do token. */
  async buscarPorId(id: string): Promise<Usuario | null> {
    const linha = await this.prisma.usuario.findUnique({ where: { id } });
    return linha ? this.paraEntidade(linha) : null;
  }

  /** UC02 e UC04: persiste a conta no PostgreSQL e devolve a entidade criada. */
  async criar(dados: NovoUsuario): Promise<Usuario> {
    try {
      const linha = await this.prisma.usuario.create({
        data: { ...dados, email: dados.email.trim().toLowerCase() },
      });
      return this.paraEntidade(linha);
    } catch (erro) {
      if (typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === 'P2002') {
        throw new EmailJaCadastradoErro();
      }
      throw erro;
    }
  }

  /** UC01/UC02/UC04: converte a linha persistida para a entidade de domínio. */
  private paraEntidade(linha: UsuarioPrisma): Usuario {
    return new Usuario({
      id: linha.id,
      nome: linha.nome,
      email: linha.email,
      telefone: linha.telefone,
      senhaHash: linha.senhaHash,
      perfil: linha.perfil as Perfil,
      ativo: linha.ativo,
      criadoEm: linha.criadoEm,
    });
  }
}
