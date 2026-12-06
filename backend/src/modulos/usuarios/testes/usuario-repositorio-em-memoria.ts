import { Perfil } from '../entidade/perfil';
import { reconstituirUsuario } from '../entidade/reconstituir-usuario';
import { DadosUsuario, Usuario } from '../entidade/usuario';
import { FiltroUsuarios, NovoUsuario, UsuarioRepositorio } from '../entidade/usuario.repositorio';

/**
 * Repositório de E-USUÁRIO em memória, usado nos testes.
 * Só é possível porque os controles dependem da abstração, e não do Prisma.
 */
export class UsuarioRepositorioEmMemoria extends UsuarioRepositorio {
  private readonly linhas = new Map<string, DadosUsuario>();

  /** Atalho dos testes para cadastrar uma conta já existente. */
  adicionar(dados: Partial<DadosUsuario> & Pick<DadosUsuario, 'email' | 'senhaHash'>): Usuario {
    const linha: DadosUsuario = {
      id: dados.id ?? `u${this.linhas.size + 1}`,
      nome: dados.nome ?? 'Maria Silva',
      perfil: dados.perfil ?? Perfil.CIDADAO,
      ativo: dados.ativo ?? true,
      criadoEm: dados.criadoEm ?? new Date(),
      telefone: dados.telefone ?? null,
      email: dados.email.trim().toLowerCase(),
      senhaHash: dados.senhaHash,
    };
    this.linhas.set(linha.id, linha);
    return reconstituirUsuario({ ...linha });
  }

  /** Lê a linha gravada, para os testes conferirem o que foi salvo. */
  linha(id: string): DadosUsuario | undefined {
    return this.linhas.get(id);
  }

  async buscarPorEmail(email: string): Promise<Usuario | null> {
    const linha = [...this.linhas.values()].find((u) => u.email === email.toLowerCase());
    return linha ? reconstituirUsuario({ ...linha }) : null;
  }

  async buscarPorId(id: string): Promise<Usuario | null> {
    const linha = this.linhas.get(id);
    return linha ? reconstituirUsuario({ ...linha }) : null;
  }

  async existeLogin(email: string): Promise<boolean> {
    return [...this.linhas.values()].some((u) => u.email === email.toLowerCase());
  }

  async listar(filtro: FiltroUsuarios): Promise<Usuario[]> {
    const busca = filtro.busca?.trim().toLowerCase();
    return [...this.linhas.values()]
      .filter((u) => u.ativo)
      .filter((u) => !filtro.perfil || u.perfil === filtro.perfil)
      .filter((u) => !busca || u.nome.toLowerCase().includes(busca) || u.email.includes(busca))
      .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime())
      .slice(filtro.deslocamento, filtro.deslocamento + filtro.limite)
      .map((u) => reconstituirUsuario({ ...u }));
  }

  async criar(dados: NovoUsuario): Promise<Usuario> {
    return this.adicionar({ ...dados });
  }

  async salvar(usuario: Usuario): Promise<void> {
    const dados = usuario.paraPersistencia();
    this.linhas.set(dados.id, { ...dados });
  }
}
