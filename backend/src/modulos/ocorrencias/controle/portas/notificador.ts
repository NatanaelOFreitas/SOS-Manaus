import { NovaNotificacao } from '../../entidade/notificacao';

/**
 * PORTA usada pelo C-OCORRÊNCIA para entregar as E-NOTIFICAÇÕES ao celular (push).
 *
 * As notificações já estão gravadas no banco quando o envio acontece, então o
 * app sempre as encontra em GET /notificacoes, mesmo que o push falhe.
 * Implementação atual: LogNotificador (registra no log). A entrega por
 * Firebase Cloud Messaging (ADR-11) entra como outra implementação desta porta,
 * sem mudar controle nem entidade.
 */
export abstract class Notificador {
  abstract enviar(notificacoes: readonly NovaNotificacao[]): Promise<void>;
}
