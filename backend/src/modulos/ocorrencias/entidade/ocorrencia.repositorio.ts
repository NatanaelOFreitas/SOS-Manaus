import { Categoria } from './categoria';
import { Local } from './local';
import { NovaOcorrencia, Ocorrencia } from './ocorrencia';
import { StatusOcorrencia } from './status';

/** RN07: filtros da lista da prefeitura (categoria, status e localização). */
export interface FiltrosOcorrencia {
  categoria?: Categoria;
  status?: StatusOcorrencia;
  /** SD11: vários status de uma vez (o mapa esconde as recusadas por padrão). */
  statusEm?: StatusOcorrencia[];
  bairro?: string;
  /** Ocorrências a até `raioMetros` de um ponto. */
  perto?: { latitude: number; longitude: number; raioMetros: number };
  /** SD14: busca pelo número do protocolo. */
  numero?: number;
  limite?: number;
  deslocamento?: number;
}

/** SD15: quantidade de ocorrências ativas por status e por categoria. */
export interface ContagemOcorrencias {
  porStatus: Partial<Record<StatusOcorrencia, number>>;
  porCategoria: Partial<Record<Categoria, number>>;
}

/**
 * Contrato de persistência de E-OCORRÊNCIA.
 *
 * Fica na camada de entidade porque descreve COMO as ocorrências são obtidas e
 * gravadas, sem dizer com qual tecnologia. A implementação com Prisma + PostGIS
 * está em `infraestrutura/prisma-ocorrencia.repositorio.ts`.
 * Ocorrências removidas (SD16) nunca são devolvidas pelas consultas.
 */
export abstract class OcorrenciaRepositorio {
  /** SD08 1.1.1.3 registrarOcorrencia(): grava a ocorrência nova e gera o número do protocolo. */
  abstract criar(nova: NovaOcorrencia): Promise<Ocorrencia>;

  /** SD13 / SD16: localiza a ocorrência pelo id. */
  abstract buscarPorId(id: string): Promise<Ocorrencia | null>;

  /** SD09 / SD14: localiza a ocorrência pelo número do protocolo. */
  abstract buscarPorNumero(numero: number): Promise<Ocorrencia | null>;

  /** SD05 1.1.1 visualizarOcorrenciasCidadao(): ocorrências de um cidadão, mais recentes primeiro. */
  abstract listarDoCidadao(cidadaoId: string): Promise<Ocorrencia[]>;

  /**
   * SD12 1.1.1 visualizarOcorrenciasPrefeitura() e SD14 buscarProtocolo(): lista com filtros (RN07).
   * Também usada pelo SD11 (C-MAPA), com o filtro de proximidade.
   */
  abstract listarParaPrefeitura(filtros: FiltrosOcorrencia): Promise<Ocorrencia[]>;

  /**
   * SD08 1.1.1.1 getListaLocalCategoriaDescricaoOcorrencias():
   * ocorrências ativas e ainda abertas, da mesma categoria, a até `raioMetros` do local.
   */
  abstract listarAbertasProximas(categoria: Categoria, local: Local, raioMetros: number): Promise<Ocorrencia[]>;

  /**
   * Grava as alterações da entidade numa transação: SD13 (status + histórico + notificações),
   * SD16 (remoção lógica), SD06 (avaliação) e SD10 (inscrição + notificação).
   * SD06: se outra avaliação foi gravada ao mesmo tempo, lança OcorrenciaJaAvaliadaErro.
   */
  abstract salvar(ocorrencia: Ocorrencia): Promise<void>;

  /** SD15: contagens para o painel principal. */
  abstract contar(): Promise<ContagemOcorrencias>;
}
