import { Categoria } from '../entidade/categoria';
import { distanciaEmMetros, Local } from '../entidade/local';
import { OcorrenciaJaAvaliadaErro } from '../entidade/erros';
import { DadosNotificacao } from '../entidade/notificacao';
import { DadosOcorrencia, NovaOcorrencia, Ocorrencia } from '../entidade/ocorrencia';
import { ContagemOcorrencias, FiltrosOcorrencia, OcorrenciaRepositorio } from '../entidade/ocorrencia.repositorio';
import { ehStatusFinal } from '../entidade/status';

/**
 * Repositório de E-OCORRÊNCIA em memória, usado nos testes.
 * Só é possível porque o C-OCORRÊNCIA depende da abstração, e não do Prisma/PostGIS.
 */
export class OcorrenciaRepositorioEmMemoria extends OcorrenciaRepositorio {
  private readonly linhas = new Map<string, DadosOcorrencia>();
  private proximoNumero = 1;
  /** E-NOTIFICAÇÃO gravadas (SD10); lidas pelo NotificacaoRepositorioEmMemoria. */
  readonly notificacoes: DadosNotificacao[] = [];

  /** Lê a linha gravada, para os testes conferirem o que foi salvo. */
  linha(id: string): DadosOcorrencia | undefined {
    return this.linhas.get(id);
  }

  async criar(nova: NovaOcorrencia): Promise<Ocorrencia> {
    const numero = this.proximoNumero++;
    const agora = new Date();
    const dados: DadosOcorrencia = {
      id: `o${numero}`,
      numero,
      cidadaoId: nova.cidadaoId,
      foto: nova.foto,
      local: { ...nova.local },
      categoria: nova.categoria,
      descricao: nova.descricao,
      status: nova.status,
      observacaoInterna: null,
      ativa: true,
      removidaPorId: null,
      criadoEm: agora,
      atualizadoEm: agora,
      historico: nova.historico.map((h) => ({ ...h, criadoEm: agora })),
      inscritos: [...nova.inscritos],
      avaliacao: null,
    };
    this.linhas.set(dados.id, dados);
    return this.entidade(dados);
  }

  async buscarPorId(id: string): Promise<Ocorrencia | null> {
    const linha = this.linhas.get(id);
    return linha?.ativa ? this.entidade(linha) : null;
  }

  async buscarPorNumero(numero: number): Promise<Ocorrencia | null> {
    const linha = this.ativas().find((o) => o.numero === numero);
    return linha ? this.entidade(linha) : null;
  }

  async listarDoCidadao(cidadaoId: string): Promise<Ocorrencia[]> {
    return this.ordenadas(this.ativas().filter((o) => o.cidadaoId === cidadaoId)).map((o) => this.entidade(o));
  }

  async listarParaPrefeitura(filtros: FiltrosOcorrencia): Promise<Ocorrencia[]> {
    const { perto } = filtros;
    const filtradas = this.ativas().filter(
      (o) =>
        (!filtros.categoria || o.categoria === filtros.categoria) &&
        (!filtros.status || o.status === filtros.status) &&
        (filtros.status || !filtros.statusEm || filtros.statusEm.includes(o.status)) &&
        (!filtros.numero || o.numero === filtros.numero) &&
        (!filtros.bairro || o.local.bairro?.toLowerCase() === filtros.bairro.toLowerCase()) &&
        (!perto || distanciaEmMetros(o.local, perto) <= perto.raioMetros),
    );
    const inicio = filtros.deslocamento ?? 0;
    return this.ordenadas(filtradas)
      .slice(inicio, inicio + (filtros.limite ?? 100))
      .map((o) => this.entidade(o));
  }

  async listarAbertasProximas(categoria: Categoria, local: Local, raioMetros: number): Promise<Ocorrencia[]> {
    return this.ativas()
      .filter((o) => o.categoria === categoria && !ehStatusFinal(o.status) && distanciaEmMetros(o.local, local) <= raioMetros)
      .map((o) => this.entidade(o));
  }

  async salvar(ocorrencia: Ocorrencia): Promise<void> {
    const { dados, avaliacaoNova, notificacoesNovas } = ocorrencia.paraPersistencia();
    // Mesmo comportamento do índice único do banco (SD06)
    if (avaliacaoNova && this.linhas.get(dados.id)?.avaliacao) throw new OcorrenciaJaAvaliadaErro();
    this.linhas.set(dados.id, structuredClone({ ...dados, atualizadoEm: new Date() }));
    for (const n of notificacoesNovas) {
      this.notificacoes.push({ ...n, id: `n${this.notificacoes.length + 1}`, lida: false, criadoEm: new Date() });
    }
  }

  async contar(): Promise<ContagemOcorrencias> {
    const contagem: ContagemOcorrencias = { porStatus: {}, porCategoria: {} };
    for (const o of this.ativas()) {
      contagem.porStatus[o.status] = (contagem.porStatus[o.status] ?? 0) + 1;
      contagem.porCategoria[o.categoria] = (contagem.porCategoria[o.categoria] ?? 0) + 1;
    }
    return contagem;
  }

  private ativas(): DadosOcorrencia[] {
    return [...this.linhas.values()].filter((o) => o.ativa);
  }

  /** Mais recentes primeiro (o número desempata registros do mesmo milissegundo). */
  private ordenadas(lista: DadosOcorrencia[]): DadosOcorrencia[] {
    return [...lista].sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime() || b.numero - a.numero);
  }

  private entidade(dados: DadosOcorrencia): Ocorrencia {
    return new Ocorrencia(structuredClone(dados));
  }
}
