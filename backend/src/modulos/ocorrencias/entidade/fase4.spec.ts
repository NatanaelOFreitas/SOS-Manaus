import { Categoria } from './categoria';
import { AvaliacaoNaoPermitidaErro, ComentarioInvalidoErro, OcorrenciaJaAvaliadaErro } from './erros';
import { Notificacao } from './notificacao';
import { DadosOcorrencia, Ocorrencia } from './ocorrencia';
import { StatusOcorrencia } from './status';

const { RECEBIDO: RC, EM_ANALISE: EA, EM_ATENDIMENTO: ED, RESOLVIDO: RS, RECUSADO: RU } = StatusOcorrencia;

/** Testes de E-OCORRÊNCIA, E-AVALIAÇÃO e E-NOTIFICAÇÃO nos casos de uso da fase 4 (SD06, SD10, SD11). */
describe('E-OCORRÊNCIA – fase 4', () => {
  const criar = (extra: Partial<DadosOcorrencia> = {}) =>
    new Ocorrencia({
      id: 'o1',
      numero: 42,
      cidadaoId: 'c1',
      foto: '/fotos/a.jpg',
      local: { latitude: -3.1, longitude: -60.02, bairro: 'Centro' },
      categoria: Categoria.BURACO,
      descricao: 'Buraco grande na rua',
      status: RC,
      observacaoInterna: null,
      ativa: true,
      removidaPorId: null,
      criadoEm: new Date('2026-05-10T12:00:00Z'),
      atualizadoEm: new Date('2026-05-10T12:00:00Z'),
      historico: [{ status: RC, observacao: null, autorId: 'c1', criadoEm: new Date('2026-05-10T12:00:00Z') }],
      inscritos: ['c1'],
      avaliacao: null,
      ...extra,
    });

  describe('SD06 – Avaliar resolução', () => {
    it('1.1.1 avaliarResolucao → 1.1.1.1 registrarSatisfacao numa ocorrência Resolvida', () => {
      const o = criar({ status: RS });
      expect(o.paraCidadao().podeSerAvaliada).toBe(true);
      o.avaliarResolucao({ cidadaoId: 'c1', satisfacao: true, comentario: '  Ficou ótimo  ' });

      expect(o.paraCidadao().avaliacao).toMatchObject({ satisfacao: true, comentario: 'Ficou ótimo' });
      expect(o.paraCidadao().podeSerAvaliada).toBe(false);
      expect(o.paraPersistencia().avaliacaoNova).toMatchObject({ cidadaoId: 'c1', satisfacao: true });
    });

    it('comentário é opcional; texto vazio vira null', () => {
      const o = criar({ status: RS });
      o.avaliarResolucao({ cidadaoId: 'c1', satisfacao: false, comentario: '   ' });
      expect(o.paraCidadao().avaliacao).toMatchObject({ satisfacao: false, comentario: null });
    });

    it.each([RC, EA, ED, RU])('RN04: ocorrência %s ainda não pode ser avaliada', (status) => {
      expect(() => criar({ status }).avaliarResolucao({ cidadaoId: 'c1', satisfacao: true })).toThrow(AvaliacaoNaoPermitidaErro);
    });

    it('cada ocorrência é avaliada uma única vez', () => {
      const o = criar({ status: RS });
      o.avaliarResolucao({ cidadaoId: 'c1', satisfacao: true });
      expect(() => o.avaliarResolucao({ cidadaoId: 'c1', satisfacao: false })).toThrow(OcorrenciaJaAvaliadaErro);
    });

    it('registrarSatisfacao recusa comentário acima de 500 caracteres', () => {
      expect(() => criar({ status: RS }).avaliarResolucao({ cidadaoId: 'c1', satisfacao: true, comentario: 'x'.repeat(501) })).toThrow(
        ComentarioInvalidoErro,
      );
    });
  });

  describe('SD10 – Receber notificação', () => {
    it('1.1.1.1 notificar(protocolo, status) monta a mensagem do status', () => {
      expect(Notificacao.notificar('SOS-2026-00042', EA, { ocorrenciaId: 'o1', usuarioId: 'c2' })).toEqual({
        ocorrenciaId: 'o1',
        usuarioId: 'c2',
        protocolo: 'SOS-2026-00042',
        status: EA,
        mensagem: 'A ocorrência SOS-2026-00042 está em análise.',
      });
    });

    it('1.1.1 definirReceberNotificacao inscreve o usuário e gera a notificação do status atual', () => {
      const o = criar({ status: EA });
      const notificacao = o.definirReceberNotificacao('c2');

      expect(notificacao).toMatchObject({ usuarioId: 'c2', status: EA, protocolo: 'SOS-2026-00042' });
      expect(o.recebeNotificacoesDe('c2')).toBe(true);
      expect(o.paraPersistencia()).toMatchObject({ inscricoesNovas: ['c2'], notificacoesNovas: [notificacao] });
    });

    it('pedir de novo não duplica inscrição nem notificação', () => {
      const o = criar();
      expect(o.definirReceberNotificacao('c1')).toBeNull(); // o dono já recebe
      expect(o.paraPersistencia().notificacoesNovas).toHaveLength(0);
    });

    it('RFA_05: cada mudança de status (SD13) notifica todos os inscritos', () => {
      const o = criar({ inscritos: ['c1', 'c2'] });
      o.atualizarStatus(EA, 'g1');
      o.atualizarStatus(ED, 'g1');

      const notificacoes = o.notificacoesGeradas();
      expect(notificacoes.map((n) => [n.usuarioId, n.status])).toEqual([
        ['c1', EA],
        ['c2', EA],
        ['c1', ED],
        ['c2', ED],
      ]);
      expect(notificacoes[2].mensagem).toBe('A ocorrência SOS-2026-00042 está em atendimento.');
    });

    it('só a observação interna muda: ninguém é notificado', () => {
      const o = criar();
      o.atualizarOcorrencia({ observacaoInterna: 'equipe 3', gestorId: 'g1' });
      expect(o.notificacoesGeradas()).toHaveLength(0);
    });
  });

  describe('SD11 – Ver mapa', () => {
    it('1.1.1 acessarMapa gera marcadores sem dados de quem registrou nem observação interna', () => {
      const [marcador] = Ocorrencia.acessarMapa([criar({ observacaoInterna: 'segredo' })]);
      expect(marcador).toMatchObject({
        id: 'o1',
        protocolo: 'SOS-2026-00042',
        latitude: -3.1,
        longitude: -60.02,
        bairro: 'Centro',
        categoria: Categoria.BURACO,
        rotuloStatus: 'Recebido',
      });
      expect(marcador).not.toHaveProperty('cidadaoId');
      expect(marcador).not.toHaveProperty('observacaoInterna');
      expect(marcador).not.toHaveProperty('foto');
    });

    it('ignora ocorrências removidas (SD16)', () => {
      expect(Ocorrencia.acessarMapa([criar({ ativa: false })])).toEqual([]);
    });
  });
});
