import { PrismaClient, Usuario as LinhaUsuario } from '@prisma/client';
import { EmailJaCadastradoErro } from '../entidade/erros';
import { Perfil } from '../entidade/perfil';
import { reconstituirUsuario } from '../entidade/reconstituir-usuario';
import { Usuario } from '../entidade/usuario';
import { FiltroUsuarios, NovoUsuario, UsuarioRepositorio } from '../entidade/usuario.repositorio';

/**
 * INFRAESTRUTURA: implementa o repositório de E-USUÁRIO com Prisma + PostgreSQL.
 *
 * Diagrama de Classes de Entidades: E-USUÁRIO e suas especializações
 * (E-CIDADÃO, E-GESTOR, E-ADMINISTRADOR) ficam numa única tabela `usuarios`,
 * diferenciadas pela coluna `perfil` (tipoUsuario).
 */
export class PrismaUsuarioRepositorio extends UsuarioRepositorio {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  /** SD01 1.1.1 getLoginSenha: busca a conta pelo login (e-mail). */
  async buscarPorEmail(email: string): Promise<Usuario | null> {
    const linha = await this.prisma.usuario.findUnique({ where: { email: email.toLowerCase() } });
    return linha ? this.paraEntidade(linha) : null;
  }

  /** E-USUÁRIO.buscarUsuario(): SD03, SD07 e validação de sessão. */
  async buscarPorId(id: string): Promise<Usuario | null> {
    const linha = await this.prisma.usuario.findUnique({ where: { id } });
    return linha ? this.paraEntidade(linha) : null;
  }

  /**
   * SD02/SD04/SD17 1.1.1.1 getListaLoginUsuarios(): consulta só o login informado.
   * Contas removidas (desativadas) continuam ocupando o login, para não haver duas contas com o mesmo e-mail.
   */
  async existeLogin(email: string): Promise<boolean> {
    const linha = await this.prisma.usuario.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true },
    });
    return linha !== null;
  }

  /** E-USUÁRIO.buscarUsuario() (VCP03 / SD03): lista as contas ativas para o administrador. */
  async listar(filtro: FiltroUsuarios): Promise<Usuario[]> {
    const busca = filtro.busca?.trim();
    const linhas = await this.prisma.usuario.findMany({
      where: {
        ativo: true,
        ...(filtro.perfil ? { perfil: filtro.perfil } : {}),
        ...(busca
          ? {
              OR: [
                { nome: { contains: busca, mode: 'insensitive' } },
                { email: { contains: busca, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { criadoEm: 'desc' },
      take: filtro.limite,
      skip: filtro.deslocamento,
    });
    return linhas.map((linha) => this.paraEntidade(linha));
  }

  /** SD02/SD04/SD17 1.1.1.1.2.1 registrarConta*(): grava a conta nova. */
  async criar(dados: NovoUsuario): Promise<Usuario> {
    try {
      const linha = await this.prisma.usuario.create({
        data: { ...dados, email: dados.email.trim().toLowerCase() },
      });
      return this.paraEntidade(linha);
    } catch (erro) {
      // Dois cadastros simultâneos com o mesmo login: o índice único do banco também aplica bloqueiaContaRepetida.
      if (typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === 'P2002') {
        throw new EmailJaCadastradoErro();
      }
      throw erro;
    }
  }

  /** SD03 1.1.1.1.1 removerUsuario() e SD07 1.1.1 editarUsuario(): grava as alterações. */
  async salvar(usuario: Usuario): Promise<void> {
    const dados = usuario.paraPersistencia();
    await this.prisma.usuario.update({
      where: { id: dados.id },
      data: { nome: dados.nome, telefone: dados.telefone ?? null, ativo: dados.ativo },
    });
  }

  /** Converte a linha da tabela na especialização certa de E-USUÁRIO. */
  private paraEntidade(linha: LinhaUsuario): Usuario {
    return reconstituirUsuario({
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
