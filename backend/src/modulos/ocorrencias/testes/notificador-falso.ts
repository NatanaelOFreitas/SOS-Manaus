import { Notificador } from '../controle/portas/notificador';
import { NovaNotificacao } from '../entidade/notificacao';

/** Notificador falso: guarda o que seria enviado por push, para os testes conferirem. */
export class NotificadorFalso extends Notificador {
  readonly enviadas: NovaNotificacao[] = [];
  falhar = false;

  async enviar(notificacoes: readonly NovaNotificacao[]): Promise<void> {
    if (this.falhar) throw new Error('push indisponível');
    this.enviadas.push(...notificacoes);
  }
}
