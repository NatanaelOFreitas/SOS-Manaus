import { StatusOcorrencia } from './status';

/** Atributos de E-NOTIFICAÇÃO (Diagrama de Classes de Entidades): `mensagem` e `idOcorrencia`. */
export interface NovaNotificacao {
  /** Atributo `idOcorrencia`: associação E-OCORRÊNCIA — E-NOTIFICAÇÃO. */
  ocorrenciaId: string;
  /** Quem recebe (cidadão que registrou ou que pediu para acompanhar, SD10). */
  usuarioId: string;
  protocolo: string;
  status: StatusOcorrencia;
  mensagem: string;
}

/** Notificação já gravada, como o app a lista. */
export interface DadosNotificacao extends NovaNotificacao {
  id: string;
  lida: boolean;
  criadoEm: Date;
}

/** Texto de cada estado do Diagrama de Estados – Ocorrência (RFA_05: avisar o cidadão a cada mudança). */
const TEXTO_POR_STATUS: Record<StatusOcorrencia, string> = {
  [StatusOcorrencia.RECEBIDO]: 'foi recebida pela prefeitura',
  [StatusOcorrencia.EM_ANALISE]: 'está em análise',
  [StatusOcorrencia.EM_ATENDIMENTO]: 'está em atendimento',
  [StatusOcorrencia.RESOLVIDO]: 'foi resolvida. Avalie a solução no app',
  [StatusOcorrencia.RECUSADO]: 'foi recusada pela prefeitura',
};

/**
 * ENTIDADE E-NOTIFICAÇÃO (Diagrama de Classes de Entidades).
 *
 * Aviso enviado ao usuário do app sobre uma ocorrência que ele acompanha.
 * Nasce em E-OCORRÊNCIA (SD10 definirReceberNotificacao e a cada mudança de
 * status do SD13); o envio por push (FCM, ADR-11) fica atrás da porta Notificador.
 */
export class Notificacao {
  /** SD10 1.1.1.1 notificar(protocolo, status): monta a mensagem para um destinatário. */
  static notificar(
    protocolo: string,
    status: StatusOcorrencia,
    destino: { ocorrenciaId: string; usuarioId: string },
  ): NovaNotificacao {
    return {
      ocorrenciaId: destino.ocorrenciaId,
      usuarioId: destino.usuarioId,
      protocolo,
      status,
      mensagem: `A ocorrência ${protocolo} ${TEXTO_POR_STATUS[status]}.`,
    };
  }
}
