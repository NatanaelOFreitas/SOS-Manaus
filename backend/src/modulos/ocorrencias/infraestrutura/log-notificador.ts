import { Notificador } from '../controle/portas/notificador';
import { NovaNotificacao } from '../entidade/notificacao';

/**
 * INFRAESTRUTURA: implementação provisória da porta Notificador.
 * Só registra no log da API; o app recebe as notificações por GET /notificacoes.
 * Para push de verdade, criar um FcmNotificador (Firebase Cloud Messaging, ADR-11)
 * e trocar esta classe em main.ts.
 */
export class LogNotificador extends Notificador {
  async enviar(notificacoes: readonly NovaNotificacao[]): Promise<void> {
    for (const n of notificacoes) {
      console.log(`[notificação] usuário ${n.usuarioId}: ${n.mensagem}`);
    }
  }
}
