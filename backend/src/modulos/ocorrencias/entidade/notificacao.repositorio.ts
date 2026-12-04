import { DadosNotificacao } from './notificacao';

/**
 * Contrato de leitura de E-NOTIFICAÇÃO (SD10 – Receber notificação).
 * As notificações são GRAVADAS junto com a ocorrência que as gerou
 * (OcorrenciaRepositorio.salvar), na mesma transação; aqui ficam só as
 * consultas da caixa de notificações do app.
 */
export abstract class NotificacaoRepositorio {
  /** Notificações do usuário, mais recentes primeiro. */
  abstract listarDoUsuario(usuarioId: string, limite: number): Promise<DadosNotificacao[]>;

  /** Marca como lida; devolve false se a notificação não existe ou é de outro usuário. */
  abstract marcarComoLida(id: string, usuarioId: string): Promise<boolean>;
}
