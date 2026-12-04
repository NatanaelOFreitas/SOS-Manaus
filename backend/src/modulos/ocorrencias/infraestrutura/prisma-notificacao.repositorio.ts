import { PrismaClient } from '@prisma/client';
import { DadosNotificacao } from '../entidade/notificacao';
import { NotificacaoRepositorio } from '../entidade/notificacao.repositorio';
import { Ocorrencia } from '../entidade/ocorrencia';
import { StatusOcorrencia } from '../entidade/status';

/** INFRAESTRUTURA: consultas de E-NOTIFICAÇÃO (SD10) com Prisma. */
export class PrismaNotificacaoRepositorio extends NotificacaoRepositorio {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async listarDoUsuario(usuarioId: string, limite: number): Promise<DadosNotificacao[]> {
    const linhas = await this.prisma.notificacao.findMany({
      // Notificações de ocorrência removida (SD16) deixam de aparecer
      where: { usuarioId, ocorrencia: { ativa: true } },
      orderBy: { criadoEm: 'desc' },
      take: limite,
      include: { ocorrencia: { select: { numero: true, criadoEm: true } } },
    });
    return linhas.map((l) => ({
      id: l.id,
      ocorrenciaId: l.ocorrenciaId,
      usuarioId: l.usuarioId,
      protocolo: Ocorrencia.formatarProtocolo(l.ocorrencia.criadoEm.getFullYear(), l.ocorrencia.numero),
      status: l.status as StatusOcorrencia,
      mensagem: l.mensagem,
      lida: l.lida,
      criadoEm: l.criadoEm,
    }));
  }

  async marcarComoLida(id: string, usuarioId: string): Promise<boolean> {
    // O filtro por usuarioId impede marcar a notificação de outra pessoa
    const { count } = await this.prisma.notificacao.updateMany({ where: { id, usuarioId }, data: { lida: true } });
    return count > 0;
  }
}
