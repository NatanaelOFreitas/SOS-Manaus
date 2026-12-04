import { Avaliacao, AvaliacaoPublica, DadosAvaliacao } from './avaliacao';
import { Categoria, ROTULO_CATEGORIA } from './categoria';
import {
  AvaliacaoNaoPermitidaErro,
  DescricaoInvalidaErro,
  FotoInvalidaErro,
  OcorrenciaDuplicadaErro,
  OcorrenciaJaAvaliadaErro,
  TransicaoStatusInvalidaErro,
} from './erros';
import { Local, validarLocal } from './local';
import { Notificacao, NovaNotificacao } from './notificacao';
import { ehStatusFinal, ROTULO_STATUS, StatusOcorrencia, TRANSICOES_PERMITIDAS } from './status';

/** Uma linha da "timeline" da ocorrência: cada transição do Diagrama de Estados. */
export interface RegistroHistorico {
  status: StatusOcorrencia;
  observacao: string | null;
  autorId: string | null;
  criadoEm: Date;
}

/** Atributos de E-OCORRÊNCIA (Diagrama de Classes de Entidades) e suas associações. */
export interface DadosOcorrencia {
  id: string;
  /** Gera o atributo `protocolo` (RN01). */
  numero: number;
  /** Associação E-CIDADÃO 1 — 0..* E-OCORRÊNCIA. */
  cidadaoId: string;
  foto: string;
  local: Local;
  categoria: Categoria;
  descricao: string;
  status: StatusOcorrencia;
  observacaoInterna: string | null;
  /** Remoção lógica do SD16. */
  ativa: boolean;
  /** Associação E-ADMINISTRADOR — E-OCORRÊNCIA (quem removeu). */
  removidaPorId: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
  /** Associação E-GESTOR — E-OCORRÊNCIA: cada atualização de status registra o gestor. */
  historico: RegistroHistorico[];
  /** SD10: usuários que recebem as notificações desta ocorrência (o dono entra ao registrar). */
  inscritos: string[];
  /** Associação E-OCORRÊNCIA — E-AVALIAÇÃO (SD06): no máximo uma. */
  avaliacao: DadosAvaliacao | null;
}

/** Dados da ocorrência nova, montados por registrarOcorrencia() (SD08 1.1.1.3). */
export interface NovaOcorrencia {
  cidadaoId: string;
  foto: string;
  local: Local;
  categoria: Categoria;
  descricao: string;
  status: StatusOcorrencia;
  historico: Omit<RegistroHistorico, 'criadoEm'>[];
  /** SD10 / RFA_05: quem registrou já recebe as notificações da própria ocorrência. */
  inscritos: string[];
}

/** SD09 1.1.1 acompanharStatus(protocolo) → ReturnStatus. */
export interface AcompanhamentoStatus {
  protocolo: string;
  status: StatusOcorrencia;
  rotuloStatus: string;
  historico: { status: StatusOcorrencia; rotuloStatus: string; data: Date }[];
}

/** Visão da ocorrência para o cidadão (SD05): sem a observação interna da prefeitura. */
export interface OcorrenciaParaCidadao {
  id: string;
  protocolo: string;
  foto: string;
  local: Local;
  categoria: Categoria;
  rotuloCategoria: string;
  descricao: string;
  status: StatusOcorrencia;
  rotuloStatus: string;
  criadoEm: Date;
  atualizadoEm: Date;
  /** SD06: avaliação do cidadão, se já houver. */
  avaliacao: AvaliacaoPublica | null;
  /** SD06 / RN04: o app mostra "Avaliar resolução" quando for true. */
  podeSerAvaliada: boolean;
}

/** Visão completa para a prefeitura (SD12, SD14, RN06): inclui observação interna e histórico. */
export interface OcorrenciaParaPrefeitura extends OcorrenciaParaCidadao {
  cidadaoId: string;
  observacaoInterna: string | null;
  historico: (RegistroHistorico & { rotuloStatus: string })[];
}

/** SD11 1.1.1 acessarMapa(local): um marcador por ocorrência, sem dados de quem registrou. */
export interface MarcadorMapa {
  id: string;
  protocolo: string;
  latitude: number;
  longitude: number;
  bairro: string | null;
  categoria: Categoria;
  rotuloCategoria: string;
  status: StatusOcorrencia;
  rotuloStatus: string;
  descricao: string;
  criadoEm: Date;
}

/** Valores para gravar: o estado da entidade e o que nasceu desde que ela foi carregada. */
export interface PersistenciaOcorrencia {
  dados: DadosOcorrencia;
  registrosNovos: RegistroHistorico[];
  /** SD10 definirReceberNotificacao(). */
  inscricoesNovas: string[];
  /** SD10 notificar(): geradas pela inscrição e por cada mudança de status (SD13). */
  notificacoesNovas: NovaNotificacao[];
  /** SD06 registrarSatisfacao(). */
  avaliacaoNova: DadosAvaliacao | null;
}

/** SD15 1.1.1 acessarPainelPrincipal(): totais por status e categoria + ocorrências recentes. */
export interface PainelPrincipal {
  total: number;
  porStatus: Record<StatusOcorrencia, number>;
  porCategoria: Record<Categoria, number>;
  recentes: OcorrenciaParaPrefeitura[];
}

/** Ocorrências abertas a até esta distância e da mesma categoria são consideradas o mesmo problema (SD08). */
export const RAIO_OCORRENCIA_REPETIDA_METROS = 50;

const PADRAO_PROTOCOLO = /^#?SOS-(\d{4})-(\d{5,})$/i;

/**
 * ENTIDADE E-OCORRÊNCIA (Diagrama de Classes de Entidades e Diagrama de Classes Geral).
 *
 * Guarda os dados do problema registrado pelo cidadão e as regras do ciclo de
 * vida descrito no Diagrama de Estados – Ocorrência. Não conhece banco, HTTP
 * nem onde a foto é guardada.
 */
export class Ocorrencia {
  /** Transições feitas desde que a entidade foi carregada (o repositório grava só estas). */
  private readonly registrosNovos: RegistroHistorico[] = [];
  private readonly inscricoesNovas: string[] = [];
  private readonly notificacoesNovas: NovaNotificacao[] = [];
  private avaliacaoNova: DadosAvaliacao | null = null;

  constructor(private readonly dados: DadosOcorrencia) {}

  // ---------------------------------------------------------------------------
  // Atributos
  // ---------------------------------------------------------------------------

  get id(): string {
    return this.dados.id;
  }

  get cidadaoId(): string {
    return this.dados.cidadaoId;
  }

  get categoria(): Categoria {
    return this.dados.categoria;
  }

  get status(): StatusOcorrencia {
    return this.dados.status;
  }

  get ativa(): boolean {
    return this.dados.ativa;
  }

  /**
   * Atributo `protocolo` (RN01 / RFA_04): único, gerado pelo sistema a partir do
   * número sequencial da ocorrência. Formato do protótipo: SOS-2026-08421.
   */
  get protocolo(): string {
    return Ocorrencia.formatarProtocolo(this.dados.criadoEm.getFullYear(), this.dados.numero);
  }

  static formatarProtocolo(ano: number, numero: number): string {
    return `SOS-${ano}-${String(numero).padStart(5, '0')}`;
  }

  /** Lê um protocolo digitado ("SOS-2026-00042" ou "#SOS-2026-00042"). */
  static lerProtocolo(texto: string): { ano: number; numero: number } | null {
    const partes = PADRAO_PROTOCOLO.exec(texto.trim());
    return partes ? { ano: Number(partes[1]), numero: Number(partes[2]) } : null;
  }

  // ---------------------------------------------------------------------------
  // SD08 – Registrar ocorrência
  // ---------------------------------------------------------------------------

  /**
   * SD08 1.1.1.2: [if input IN listaOcorrencias] bloqueiaOcorrenciaRepetida().
   * `listaOcorrencias` é o resultado de getListaLocalCategoriaDescricaoOcorrencias()
   * (1.1.1.1): ocorrências ainda abertas, da mesma categoria, perto do mesmo local.
   * Se houver alguma, é o mesmo problema: 1.1.1.2.1 identificadaOcorrenciaDuplicada().
   */
  static bloqueiaOcorrenciaRepetida(listaOcorrencias: readonly Ocorrencia[]): void {
    const existente = listaOcorrencias.find((o) => o.ativa && !ehStatusFinal(o.status));
    if (existente) throw new OcorrenciaDuplicadaErro(existente.protocolo);
  }

  /**
   * SD08 1.1.1.3: [if input NOT IN listaOcorrencias] registrarOcorrencia().
   * RN02: foto, local, categoria e descrição são obrigatórios.
   * Diagrama de Estados: "/ Enviar ocorrência" leva ao estado inicial Recebido (RC).
   */
  static registrarOcorrencia(dados: {
    cidadaoId: string;
    foto: string;
    local: Local;
    categoria: Categoria;
    descricao: string;
  }): NovaOcorrencia {
    if (!dados.foto?.trim()) throw new FotoInvalidaErro();
    const { local, descricao } = Ocorrencia.validarRegistro(dados);

    return {
      cidadaoId: dados.cidadaoId,
      foto: dados.foto,
      local,
      categoria: dados.categoria,
      descricao,
      status: StatusOcorrencia.RECEBIDO,
      historico: [{ status: StatusOcorrencia.RECEBIDO, observacao: null, autorId: dados.cidadaoId }],
      inscritos: [dados.cidadaoId],
    };
  }

  /**
   * RN02: regras de local e descrição, conferidas antes de a foto ser guardada
   * (assim um registro inválido não deixa foto órfã no armazenamento).
   */
  static validarRegistro(dados: { local: Local; descricao: string }): { local: Local; descricao: string } {
    const descricao = dados.descricao.trim();
    if (descricao.length < 10 || descricao.length > 1000) throw new DescricaoInvalidaErro();
    return { local: validarLocal(dados.local), descricao };
  }

  // ---------------------------------------------------------------------------
  // SD05 / SD09 – Visualizar e acompanhar (Cidadão)
  // ---------------------------------------------------------------------------

  /** SD05 / SD09: a ocorrência é do cidadão que está pedindo? */
  pertenceA(cidadaoId: string): boolean {
    return this.dados.cidadaoId === cidadaoId;
  }

  /** SD09 / SD10: o usuário pediu para acompanhar esta ocorrência (ou é o dono dela)? */
  recebeNotificacoesDe(usuarioId: string): boolean {
    return this.dados.inscritos.includes(usuarioId);
  }

  /** SD09 1.1.1 acompanharStatus(protocolo) → ReturnStatus: status atual e a linha do tempo. */
  acompanharStatus(): AcompanhamentoStatus {
    return {
      protocolo: this.protocolo,
      status: this.dados.status,
      rotuloStatus: ROTULO_STATUS[this.dados.status],
      historico: this.historico().map((h) => ({ status: h.status, rotuloStatus: ROTULO_STATUS[h.status], data: h.criadoEm })),
    };
  }

  // ---------------------------------------------------------------------------
  // SD13 – Atualizar ocorrência (Gestor Público)
  // ---------------------------------------------------------------------------

  /**
   * SD13 1.1.1 atualizarOcorrencia(status).
   * Muda o status (respeitando o Diagrama de Estados) e/ou a observação interna.
   * Cada mudança de status fica registrada com o gestor que a fez.
   */
  atualizarOcorrencia(alteracao: { status?: StatusOcorrencia; observacaoInterna?: string | null; gestorId: string }): void {
    if (alteracao.status !== undefined && alteracao.status !== this.dados.status) {
      this.atualizarStatus(alteracao.status, alteracao.gestorId, alteracao.observacaoInterna ?? null);
    }
    if (alteracao.observacaoInterna !== undefined) {
      this.dados.observacaoInterna = alteracao.observacaoInterna?.trim() || null;
    }
  }

  /**
   * E-OCORRÊNCIA.atualizarStatus(): aplica uma transição do Diagrama de Estados – Ocorrência.
   * Só aceita as setas do diagrama (RC→EA, EA→ED, EA→RU, ED→RS); RS e RU são finais.
   */
  atualizarStatus(novo: StatusOcorrencia, gestorId: string, observacao: string | null = null): void {
    const permitidos = TRANSICOES_PERMITIDAS[this.dados.status];
    if (!permitidos.includes(novo)) {
      throw new TransicaoStatusInvalidaErro(this.dados.status, novo, permitidos);
    }
    this.dados.status = novo;
    const registro: RegistroHistorico = { status: novo, observacao: observacao?.trim() || null, autorId: gestorId, criadoEm: new Date() };
    this.dados.historico.push(registro);
    this.registrosNovos.push(registro);

    // SD10 1.1.1.1 notificar(protocolo, status): cada inscrito é avisado da mudança (RFA_05)
    for (const usuarioId of this.dados.inscritos) {
      this.notificacoesNovas.push(Notificacao.notificar(this.protocolo, novo, { ocorrenciaId: this.id, usuarioId }));
    }
  }

  // ---------------------------------------------------------------------------
  // SD06 – Avaliar resolução (Cidadão)
  // ---------------------------------------------------------------------------

  /**
   * SD06 1.1.1 avaliarResolucao() → 1.1.1.1 E-AVALIAÇÃO.registrarSatisfacao().
   * RN04: só a ocorrência Resolvida (RS) pode ser avaliada, uma única vez.
   * Quem pode avaliar (o cidadão que registrou) é conferido pelo C-OCORRÊNCIA.
   */
  avaliarResolucao(avaliacao: { cidadaoId: string; satisfacao: boolean; comentario?: string | null }): void {
    if (this.dados.status !== StatusOcorrencia.RESOLVIDO) throw new AvaliacaoNaoPermitidaErro();
    if (this.dados.avaliacao) throw new OcorrenciaJaAvaliadaErro();
    const registrada = Avaliacao.registrarSatisfacao(avaliacao); // 1.1.1.1
    this.dados.avaliacao = registrada;
    this.avaliacaoNova = registrada;
  }

  // ---------------------------------------------------------------------------
  // SD10 – Receber notificação (Usuário do app)
  // ---------------------------------------------------------------------------

  /**
   * SD10 1.1.1 definirReceberNotificacao(protocolo).
   * O usuário passa a receber as notificações desta ocorrência e já recebe a
   * primeira, com o status atual (1.1.1.1 notificar(protocolo, status)).
   * Pedir de novo não duplica a inscrição nem a notificação.
   * Devolve a notificação gerada, ou null quando o usuário já recebia.
   */
  definirReceberNotificacao(usuarioId: string): NovaNotificacao | null {
    if (this.recebeNotificacoesDe(usuarioId)) return null;
    this.dados.inscritos.push(usuarioId);
    this.inscricoesNovas.push(usuarioId);
    const notificacao = Notificacao.notificar(this.protocolo, this.dados.status, { ocorrenciaId: this.id, usuarioId }); // 1.1.1.1
    this.notificacoesNovas.push(notificacao);
    return notificacao;
  }

  /** Notificações geradas nesta operação, para o C-OCORRÊNCIA enviar por push depois de gravar. */
  notificacoesGeradas(): NovaNotificacao[] {
    return [...this.notificacoesNovas];
  }

  // ---------------------------------------------------------------------------
  // SD11 – Ver mapa das ocorrências (Usuário do app)
  // ---------------------------------------------------------------------------

  /**
   * SD11 1.1.1 acessarMapa(local): transforma as ocorrências da região em
   * marcadores. O mapa é público para os usuários do app, então não leva o
   * cidadão que registrou nem a observação interna (RN06).
   */
  static acessarMapa(ocorrencias: readonly Ocorrencia[]): MarcadorMapa[] {
    return ocorrencias
      .filter((o) => o.ativa)
      .map((o) => {
        const d = o.dados;
        return {
          id: d.id,
          protocolo: o.protocolo,
          latitude: d.local.latitude,
          longitude: d.local.longitude,
          bairro: d.local.bairro ?? null,
          categoria: d.categoria,
          rotuloCategoria: ROTULO_CATEGORIA[d.categoria],
          status: d.status,
          rotuloStatus: ROTULO_STATUS[d.status],
          descricao: d.descricao,
          criadoEm: d.criadoEm,
        };
      });
  }

  // ---------------------------------------------------------------------------
  // SD16 – Remover ocorrências (Administrador)
  // ---------------------------------------------------------------------------

  /**
   * SD16 1.1.1.1.1 removerOcorrencia().
   * Remoção lógica: a ocorrência deixa de aparecer nas consultas, mas o registro
   * continua no banco, com quem a removeu.
   */
  removerOcorrencia(administradorId: string): void {
    this.dados.ativa = false;
    this.dados.removidaPorId = administradorId;
  }

  // ---------------------------------------------------------------------------
  // SD15 – Acessar painel principal (Gestor Público)
  // ---------------------------------------------------------------------------

  /**
   * SD15 1.1.1 acessarPainelPrincipal(): monta o resumo do painel da prefeitura
   * (totais por status e por categoria + ocorrências mais recentes).
   */
  static acessarPainelPrincipal(
    contagem: { porStatus: Partial<Record<StatusOcorrencia, number>>; porCategoria: Partial<Record<Categoria, number>> },
    recentes: readonly Ocorrencia[],
  ): PainelPrincipal {
    const porStatus = Object.fromEntries(
      Object.values(StatusOcorrencia).map((s) => [s, contagem.porStatus[s] ?? 0]),
    ) as Record<StatusOcorrencia, number>;
    const porCategoria = Object.fromEntries(
      Object.values(Categoria).map((c) => [c, contagem.porCategoria[c] ?? 0]),
    ) as Record<Categoria, number>;
    const total = Object.values(porStatus).reduce((soma, n) => soma + n, 0);
    return { total, porStatus, porCategoria, recentes: recentes.map((o) => o.paraPrefeitura()) };
  }

  // ---------------------------------------------------------------------------
  // Visões e persistência
  // ---------------------------------------------------------------------------

  /** SD05: o que o cidadão vê (sem observação interna). */
  paraCidadao(): OcorrenciaParaCidadao {
    const d = this.dados;
    return {
      id: d.id,
      protocolo: this.protocolo,
      foto: d.foto,
      local: { ...d.local },
      categoria: d.categoria,
      rotuloCategoria: ROTULO_CATEGORIA[d.categoria],
      descricao: d.descricao,
      status: d.status,
      rotuloStatus: ROTULO_STATUS[d.status],
      criadoEm: d.criadoEm,
      atualizadoEm: d.atualizadoEm,
      avaliacao: d.avaliacao ? Avaliacao.paraPublico(d.avaliacao) : null,
      podeSerAvaliada: d.status === StatusOcorrencia.RESOLVIDO && !d.avaliacao,
    };
  }

  /** SD12 / SD14 / RN06: o que a prefeitura vê. */
  paraPrefeitura(): OcorrenciaParaPrefeitura {
    return {
      ...this.paraCidadao(),
      cidadaoId: this.dados.cidadaoId,
      observacaoInterna: this.dados.observacaoInterna,
      historico: this.historico().map((h) => ({ ...h, rotuloStatus: ROTULO_STATUS[h.status] })),
    };
  }

  /** Cópia dos dados e de tudo o que nasceu nesta operação, para o repositório gravar. */
  paraPersistencia(): PersistenciaOcorrencia {
    return {
      dados: {
        ...this.dados,
        local: { ...this.dados.local },
        historico: this.historico(),
        inscritos: [...this.dados.inscritos],
        avaliacao: this.dados.avaliacao ? { ...this.dados.avaliacao } : null,
      },
      registrosNovos: [...this.registrosNovos],
      inscricoesNovas: [...this.inscricoesNovas],
      notificacoesNovas: this.notificacoesGeradas(),
      avaliacaoNova: this.avaliacaoNova ? { ...this.avaliacaoNova } : null,
    };
  }

  private historico(): RegistroHistorico[] {
    return [...this.dados.historico].sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime());
  }
}
