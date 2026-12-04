import { DadosNotificacao } from '../entidade/notificacao';
import { NotificacaoRepositorio } from '../entidade/notificacao.repositorio';
import { OcorrenciaRepositorioEmMemoria } from './ocorrencia-repositorio-em-memoria';

/** Consultas de E-NOTIFICAÇÃO em memória: lê o que o repositório de ocorrências gravou. */
export class NotificacaoRepositorioEmMemoria extends NotificacaoRepositorio {
  constructor(private readonly ocorrencias: OcorrenciaRepositorioEmMemoria) {
    super();
  }

  async listarDoUsuario(usuarioId: string, limite: number): Promise<DadosNotificacao[]> {
    return this.ocorrencias.notificacoes
      .filter((n) => n.usuarioId === usuarioId && this.ocorrencias.linha(n.ocorrenciaId)?.ativa)
      .reverse()
      .slice(0, limite)
      .map((n) => ({ ...n }));
  }

  async marcarComoLida(id: string, usuarioId: string): Promise<boolean> {
    const notificacao = this.ocorrencias.notificacoes.find((n) => n.id === id && n.usuarioId === usuarioId);
    if (notificacao) notificacao.lida = true;
    return Boolean(notificacao);
  }
}
