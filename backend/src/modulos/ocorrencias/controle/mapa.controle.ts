import { Ator, garantirCidadao } from '../entidade/atores';
import { Categoria } from '../entidade/categoria';
import { MarcadorMapa, Ocorrencia } from '../entidade/ocorrencia';
import { OcorrenciaRepositorio } from '../entidade/ocorrencia.repositorio';
import { StatusOcorrencia } from '../entidade/status';

/** SD11 1.1 processaVisualizarMapa(local): centro e raio da área visível no mapa do app. */
export interface LocalMapa {
  latitude: number;
  longitude: number;
  raioMetros: number;
}

/** Filtros opcionais do mapa (mesmas categorias e status da RN07). */
export interface FiltrosMapa {
  categoria?: Categoria;
  status?: StatusOcorrencia;
}

/** Máximo de marcadores por consulta (o app pede de novo ao mover o mapa). */
export const LIMITE_MARCADORES = 100;

/**
 * Sem filtro de status, o mapa mostra os problemas em andamento e os resolvidos;
 * as ocorrências recusadas (RU) não são problemas reais e ficam de fora.
 */
const STATUS_VISIVEIS_NO_MAPA = [
  StatusOcorrencia.RECEBIDO,
  StatusOcorrencia.EM_ANALISE,
  StatusOcorrencia.EM_ATENDIMENTO,
  StatusOcorrencia.RESOLVIDO,
];

/**
 * CONTROLE C-MAPA (Diagrama de Classes Geral).
 *
 * Caso de uso UC11 Ver mapa das ocorrências (SD11):
 *   1       solicitarVisualizaMapa()       Usuário do app → F-MAPA
 *   1.1     processaVisualizarMapa(local)  ← fronteira F-MAPA
 *   1.1.1   acessarMapa(local)             → E-OCORRÊNCIA
 *
 * A busca por proximidade usa o mesmo repositório de E-OCORRÊNCIA (PostGIS, ADR-05).
 */
export class MapaControle {
  constructor(private readonly ocorrencias: OcorrenciaRepositorio) {}

  /** SD11 1.1 processaVisualizarMapa(local). */
  async processaVisualizarMapa(ator: Ator, local: LocalMapa, filtros: FiltrosMapa = {}): Promise<MarcadorMapa[]> {
    garantirCidadao(ator); // ator do SD11: Usuário do app
    const lista = await this.ocorrencias.listarParaPrefeitura({
      perto: local,
      categoria: filtros.categoria,
      status: filtros.status,
      statusEm: filtros.status ? undefined : STATUS_VISIVEIS_NO_MAPA,
      limite: LIMITE_MARCADORES,
    });
    return Ocorrencia.acessarMapa(lista); // 1.1.1 acessarMapa(local)
  }
}
