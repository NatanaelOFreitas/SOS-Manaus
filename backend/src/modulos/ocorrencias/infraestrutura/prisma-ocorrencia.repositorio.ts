import { Prisma, PrismaClient } from '@prisma/client';
import { Categoria } from '../entidade/categoria';
import { OcorrenciaJaAvaliadaErro } from '../entidade/erros';
import { Local } from '../entidade/local';
import { NovaOcorrencia, Ocorrencia } from '../entidade/ocorrencia';
import { ContagemOcorrencias, FiltrosOcorrencia, OcorrenciaRepositorio } from '../entidade/ocorrencia.repositorio';
import { StatusOcorrencia } from '../entidade/status';

const incluirHistorico = {
  historico: { orderBy: { criadoEm: 'asc' } },
  inscricoes: { select: { usuarioId: true } }, // SD10
  avaliacao: true, // SD06
} satisfies Prisma.OcorrenciaInclude;
type LinhaOcorrencia = Prisma.OcorrenciaGetPayload<{ include: typeof incluirHistorico }>;

/** Limite de itens por consulta da prefeitura, para a resposta não crescer sem fim. */
const LIMITE_PADRAO = 100;

/**
 * INFRAESTRUTURA: implementa o repositório de E-OCORRÊNCIA com Prisma + PostgreSQL/PostGIS.
 *
 * As consultas por proximidade (SD08 getListaLocalCategoriaDescricaoOcorrencias e o
 * filtro de localização da RN07) usam funções do PostGIS (ADR-05) calculadas a partir
 * de latitude/longitude, com SQL parametrizado (Prisma.sql), sem concatenar texto.
 */
export class PrismaOcorrenciaRepositorio extends OcorrenciaRepositorio {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  /** SD08 1.1.1.3 registrarOcorrencia(): grava a ocorrência e o primeiro registro (RC) da linha do tempo. */
  async criar(nova: NovaOcorrencia): Promise<Ocorrencia> {
    const linha = await this.prisma.ocorrencia.create({
      data: {
        cidadaoId: nova.cidadaoId,
        foto: nova.foto,
        latitude: nova.local.latitude,
        longitude: nova.local.longitude,
        endereco: nova.local.endereco ?? null,
        bairro: nova.local.bairro ?? null,
        categoria: nova.categoria,
        descricao: nova.descricao,
        status: nova.status,
        historico: { create: nova.historico.map((h) => ({ status: h.status, observacao: h.observacao, autorId: h.autorId })) },
        // SD10 / RFA_05: o cidadão que registrou recebe as notificações da ocorrência
        inscricoes: { create: nova.inscritos.map((usuarioId) => ({ usuarioId })) },
      },
      include: incluirHistorico,
    });
    return this.paraEntidade(linha);
  }

  async buscarPorId(id: string): Promise<Ocorrencia | null> {
    const linha = await this.prisma.ocorrencia.findFirst({ where: { id, ativa: true }, include: incluirHistorico });
    return linha ? this.paraEntidade(linha) : null;
  }

  /** SD09 / SD14: o número vem do protocolo digitado. */
  async buscarPorNumero(numero: number): Promise<Ocorrencia | null> {
    const linha = await this.prisma.ocorrencia.findFirst({ where: { numero, ativa: true }, include: incluirHistorico });
    return linha ? this.paraEntidade(linha) : null;
  }

  /** SD05 1.1.1 visualizarOcorrenciasCidadao(). */
  async listarDoCidadao(cidadaoId: string): Promise<Ocorrencia[]> {
    const linhas = await this.prisma.ocorrencia.findMany({
      where: { cidadaoId, ativa: true },
      orderBy: { criadoEm: 'desc' },
      include: incluirHistorico,
    });
    return linhas.map((l) => this.paraEntidade(l));
  }

  /** SD12 1.1.1 visualizarOcorrenciasPrefeitura() com os filtros da RN07; SD14 por categoria. */
  async listarParaPrefeitura(filtros: FiltrosOcorrencia): Promise<Ocorrencia[]> {
    const idsProximos = filtros.perto
      ? await this.idsProximos(filtros.perto, filtros.perto.raioMetros, Prisma.sql`TRUE`)
      : undefined;

    const linhas = await this.prisma.ocorrencia.findMany({
      where: {
        ativa: true,
        categoria: filtros.categoria,
        status: filtros.status ?? (filtros.statusEm ? { in: filtros.statusEm } : undefined),
        numero: filtros.numero,
        bairro: filtros.bairro ? { equals: filtros.bairro, mode: 'insensitive' } : undefined,
        id: idsProximos ? { in: idsProximos } : undefined,
      },
      orderBy: { criadoEm: 'desc' },
      take: Math.min(filtros.limite ?? LIMITE_PADRAO, LIMITE_PADRAO),
      skip: filtros.deslocamento ?? 0,
      include: incluirHistorico,
    });
    return linhas.map((l) => this.paraEntidade(l));
  }

  /** SD08 1.1.1.1 getListaLocalCategoriaDescricaoOcorrencias(): abertas (RC, EA, ED), mesma categoria, perto do local. */
  async listarAbertasProximas(categoria: Categoria, local: Local, raioMetros: number): Promise<Ocorrencia[]> {
    const ids = await this.idsProximos(
      local,
      raioMetros,
      Prisma.sql`categoria = ${categoria}::"Categoria" AND status IN ('RC', 'EA', 'ED')`,
    );
    if (ids.length === 0) return [];
    const linhas = await this.prisma.ocorrencia.findMany({ where: { id: { in: ids } }, include: incluirHistorico });
    return linhas.map((l) => this.paraEntidade(l));
  }

  /**
   * Grava numa única transação a ocorrência e o que nasceu na operação:
   * SD13 transições + notificações, SD16 remoção lógica, SD06 avaliação, SD10 inscrição + notificação.
   */
  async salvar(ocorrencia: Ocorrencia): Promise<void> {
    const { dados, registrosNovos, inscricoesNovas, notificacoesNovas, avaliacaoNova } = ocorrencia.paraPersistencia();
    try {
      await this.prisma.$transaction([
        this.prisma.ocorrencia.update({
          where: { id: dados.id },
          data: {
            status: dados.status,
            observacaoInterna: dados.observacaoInterna,
            ativa: dados.ativa,
            removidaPorId: dados.removidaPorId,
          },
        }),
        this.prisma.historicoStatus.createMany({
          data: registrosNovos.map((r) => ({
            ocorrenciaId: dados.id,
            status: r.status,
            observacao: r.observacao,
            autorId: r.autorId,
            criadoEm: r.criadoEm,
          })),
        }),
        // SD10 definirReceberNotificacao()
        this.prisma.inscricaoNotificacao.createMany({
          data: inscricoesNovas.map((usuarioId) => ({ ocorrenciaId: dados.id, usuarioId })),
          skipDuplicates: true,
        }),
        // SD10 notificar(protocolo, status)
        this.prisma.notificacao.createMany({
          data: notificacoesNovas.map((n) => ({
            ocorrenciaId: n.ocorrenciaId,
            usuarioId: n.usuarioId,
            mensagem: n.mensagem,
            status: n.status,
          })),
        }),
        // SD06 registrarSatisfacao()
        ...(avaliacaoNova
          ? [
              this.prisma.avaliacao.create({
                data: {
                  ocorrenciaId: dados.id,
                  cidadaoId: avaliacaoNova.cidadaoId,
                  satisfacao: avaliacaoNova.satisfacao,
                  comentario: avaliacaoNova.comentario,
                  criadoEm: avaliacaoNova.criadoEm,
                },
              }),
            ]
          : []),
      ]);
    } catch (erro) {
      // SD06: duas avaliações ao mesmo tempo — o índice único ocorrencia_id barra a segunda
      if (avaliacaoNova && erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        throw new OcorrenciaJaAvaliadaErro();
      }
      throw erro;
    }
  }

  /** SD15: contagens por status e por categoria das ocorrências ativas. */
  async contar(): Promise<ContagemOcorrencias> {
    const [porStatus, porCategoria] = await Promise.all([
      this.prisma.ocorrencia.groupBy({ by: ['status'], where: { ativa: true }, _count: { _all: true } }),
      this.prisma.ocorrencia.groupBy({ by: ['categoria'], where: { ativa: true }, _count: { _all: true } }),
    ]);
    return {
      porStatus: Object.fromEntries(porStatus.map((g) => [g.status, g._count._all])),
      porCategoria: Object.fromEntries(porCategoria.map((g) => [g.categoria, g._count._all])),
    };
  }

  /** Ids das ocorrências ativas a até `raioMetros` do ponto (PostGIS, distância real em metros). */
  private async idsProximos(
    ponto: { latitude: number; longitude: number },
    raioMetros: number,
    condicaoExtra: Prisma.Sql,
  ): Promise<string[]> {
    const linhas = await this.prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT id FROM ocorrencias
      WHERE ativa = TRUE
        AND ${condicaoExtra}
        AND ST_DWithin(
          ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography,
          ST_SetSRID(ST_MakePoint(${ponto.longitude}, ${ponto.latitude}), 4326)::geography,
          ${raioMetros}
        )`);
    return linhas.map((l) => l.id);
  }

  /** Converte a linha do banco na entidade E-OCORRÊNCIA. */
  private paraEntidade(linha: LinhaOcorrencia): Ocorrencia {
    return new Ocorrencia({
      id: linha.id,
      numero: linha.numero,
      cidadaoId: linha.cidadaoId,
      foto: linha.foto,
      local: { latitude: linha.latitude, longitude: linha.longitude, endereco: linha.endereco, bairro: linha.bairro },
      categoria: linha.categoria as Categoria,
      descricao: linha.descricao,
      status: linha.status as StatusOcorrencia,
      observacaoInterna: linha.observacaoInterna,
      ativa: linha.ativa,
      removidaPorId: linha.removidaPorId,
      criadoEm: linha.criadoEm,
      atualizadoEm: linha.atualizadoEm,
      historico: linha.historico.map((h) => ({
        status: h.status as StatusOcorrencia,
        observacao: h.observacao,
        autorId: h.autorId,
        criadoEm: h.criadoEm,
      })),
      inscritos: linha.inscricoes.map((i) => i.usuarioId),
      avaliacao: linha.avaliacao
        ? {
            cidadaoId: linha.avaliacao.cidadaoId,
            satisfacao: linha.avaliacao.satisfacao,
            comentario: linha.avaliacao.comentario,
            criadoEm: linha.avaliacao.criadoEm,
          }
        : null,
    });
  }
}
