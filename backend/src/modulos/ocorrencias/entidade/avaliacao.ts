import { ComentarioInvalidoErro } from './erros';

/** Atributos de E-AVALIAÇÃO (Diagrama de Classes de Entidades): `satisfacao` e `comentario`. */
export interface DadosAvaliacao {
  /** Associação E-CIDADÃO 1 — 0..* E-AVALIAÇÃO: quem avaliou. */
  cidadaoId: string;
  /** "O problema foi realmente resolvido?" (Design Sprint): sim = true, não = false. */
  satisfacao: boolean;
  comentario: string | null;
  criadoEm: Date;
}

/** O que o app mostra da avaliação. */
export interface AvaliacaoPublica {
  satisfacao: boolean;
  comentario: string | null;
  criadoEm: Date;
}

/** Tamanho máximo do comentário opcional da avaliação. */
export const TAMANHO_MAXIMO_COMENTARIO = 500;

/**
 * ENTIDADE E-AVALIAÇÃO (Diagrama de Classes de Entidades).
 *
 * Opinião do cidadão sobre a solução dada pela prefeitura (UC06 / SD06).
 * É criada somente por E-OCORRÊNCIA.avaliarResolucao(), que confere as regras
 * da ocorrência (RN04: só ocorrência Resolvida; uma avaliação por ocorrência).
 */
export class Avaliacao {
  /**
   * SD06 1.1.1.1 registrarSatisfacao(): monta a avaliação com a satisfação
   * (sim/não) e o comentário opcional.
   */
  static registrarSatisfacao(dados: { cidadaoId: string; satisfacao: boolean; comentario?: string | null }): DadosAvaliacao {
    const comentario = dados.comentario?.trim() || null;
    if (comentario && comentario.length > TAMANHO_MAXIMO_COMENTARIO) throw new ComentarioInvalidoErro();
    return { cidadaoId: dados.cidadaoId, satisfacao: dados.satisfacao, comentario, criadoEm: new Date() };
  }

  static paraPublico(dados: DadosAvaliacao): AvaliacaoPublica {
    return { satisfacao: dados.satisfacao, comentario: dados.comentario, criadoEm: dados.criadoEm };
  }
}
