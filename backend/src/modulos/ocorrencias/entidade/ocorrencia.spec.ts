import { Categoria } from './categoria';
import { DescricaoInvalidaErro, FotoInvalidaErro, LocalInvalidoErro, OcorrenciaDuplicadaErro, TransicaoStatusInvalidaErro } from './erros';
import { distanciaEmMetros } from './local';
import { DadosOcorrencia, Ocorrencia } from './ocorrencia';
import { StatusOcorrencia } from './status';

const { RECEBIDO: RC, EM_ANALISE: EA, EM_ATENDIMENTO: ED, RESOLVIDO: RS, RECUSADO: RU } = StatusOcorrencia;

/** Testes da ENTIDADE E-OCORRÊNCIA e do Diagrama de Estados – Ocorrência: regras puras, sem banco nem HTTP. */
describe('E-OCORRÊNCIA', () => {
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

  describe('Diagrama de Estados – Ocorrência', () => {
    it('segue o caminho feliz RC → EA → ED → RS (Analisar queixa, Avaliar [True], Concluir)', () => {
      const o = criar();
      o.atualizarStatus(EA, 'g1');
      o.atualizarStatus(ED, 'g1');
      o.atualizarStatus(RS, 'g1');
      expect(o.status).toBe(RS);
      expect(o.acompanharStatus().historico.map((h) => h.status)).toEqual([RC, EA, ED, RS]);
    });

    it('EA → RU quando as informações não são válidas (Avaliar [False])', () => {
      const o = criar({ status: EA });
      o.atualizarStatus(RU, 'g1');
      expect(o.status).toBe(RU);
    });

    it('recusa setas que não existem no diagrama', () => {
      expect(() => criar().atualizarStatus(ED, 'g1')).toThrow(TransicaoStatusInvalidaErro); // RC → ED
      expect(() => criar().atualizarStatus(RS, 'g1')).toThrow(TransicaoStatusInvalidaErro); // RC → RS
      expect(() => criar({ status: EA }).atualizarStatus(RS, 'g1')).toThrow(TransicaoStatusInvalidaErro); // EA → RS
      expect(() => criar({ status: ED }).atualizarStatus(RU, 'g1')).toThrow(TransicaoStatusInvalidaErro); // ED → RU
      expect(() => criar({ status: EA }).atualizarStatus(RC, 'g1')).toThrow(TransicaoStatusInvalidaErro); // voltar
    });

    it('RS e RU levam ao estado final: não mudam mais', () => {
      expect(() => criar({ status: RS }).atualizarStatus(EA, 'g1')).toThrow('já está encerrada');
      expect(() => criar({ status: RU }).atualizarStatus(EA, 'g1')).toThrow('já está encerrada');
    });
  });

  describe('SD13 atualizarOcorrencia(status)', () => {
    it('registra o gestor na linha do tempo e grava a observação interna', () => {
      const o = criar();
      o.atualizarOcorrencia({ status: EA, observacaoInterna: 'Enviado à Seminf', gestorId: 'g1' });
      const { dados, registrosNovos } = o.paraPersistencia();
      expect(dados.observacaoInterna).toBe('Enviado à Seminf');
      expect(registrosNovos).toHaveLength(1);
      expect(registrosNovos[0]).toMatchObject({ status: EA, autorId: 'g1' });
    });

    it('só a observação, sem mudar o status, não cria transição', () => {
      const o = criar();
      o.atualizarOcorrencia({ observacaoInterna: 'Aguardando equipe', gestorId: 'g1' });
      expect(o.status).toBe(RC);
      expect(o.paraPersistencia().registrosNovos).toHaveLength(0);
    });
  });

  describe('SD08 registrarOcorrencia / bloqueiaOcorrenciaRepetida', () => {
    const dados = { cidadaoId: 'c1', foto: '/fotos/a.jpg', local: { latitude: -3.1, longitude: -60.02 }, categoria: Categoria.LIXO, descricao: '  Lixo acumulado na calçada  ' };

    it('registrarOcorrencia começa no estado Recebido (RC)', () => {
      const nova = Ocorrencia.registrarOcorrencia(dados);
      expect(nova).toMatchObject({ status: RC, descricao: 'Lixo acumulado na calçada' });
      expect(nova.historico).toEqual([{ status: RC, observacao: null, autorId: 'c1' }]);
    });

    it('RN02: foto, descrição e local são obrigatórios', () => {
      expect(() => Ocorrencia.registrarOcorrencia({ ...dados, foto: '' })).toThrow(FotoInvalidaErro);
      expect(() => Ocorrencia.registrarOcorrencia({ ...dados, descricao: 'curta' })).toThrow(DescricaoInvalidaErro);
      expect(() => Ocorrencia.registrarOcorrencia({ ...dados, local: { latitude: 200, longitude: 0 } })).toThrow(LocalInvalidoErro);
    });

    it('bloqueiaOcorrenciaRepetida: há ocorrência aberta igual → informa o protocolo existente', () => {
      expect(() => Ocorrencia.bloqueiaOcorrenciaRepetida([criar()])).toThrow(OcorrenciaDuplicadaErro);
      expect(() => Ocorrencia.bloqueiaOcorrenciaRepetida([criar()])).toThrow('SOS-2026-00042');
    });

    it('bloqueiaOcorrenciaRepetida: lista vazia ou só encerradas → pode registrar', () => {
      expect(() => Ocorrencia.bloqueiaOcorrenciaRepetida([])).not.toThrow();
      expect(() => Ocorrencia.bloqueiaOcorrenciaRepetida([criar({ status: RS }), criar({ status: RU })])).not.toThrow();
    });
  });

  describe('RN01 protocolo', () => {
    it('é gerado no formato do protótipo e pode ser lido de volta', () => {
      expect(criar().protocolo).toBe('SOS-2026-00042');
      expect(Ocorrencia.lerProtocolo('#sos-2026-00042')).toEqual({ ano: 2026, numero: 42 });
      expect(Ocorrencia.lerProtocolo('qualquer coisa')).toBeNull();
    });
  });

  describe('visões, SD15 e SD16', () => {
    it('o cidadão não vê a observação interna; a prefeitura vê', () => {
      const o = criar({ observacaoInterna: 'nota interna' });
      expect(o.paraCidadao()).not.toHaveProperty('observacaoInterna');
      expect(o.paraPrefeitura().observacaoInterna).toBe('nota interna');
    });

    it('SD16 removerOcorrencia: remoção lógica com quem removeu', () => {
      const o = criar();
      o.removerOcorrencia('a1');
      expect(o.paraPersistencia().dados).toMatchObject({ ativa: false, removidaPorId: 'a1' });
    });

    it('SD15 acessarPainelPrincipal: completa os totais com zero', () => {
      const painel = Ocorrencia.acessarPainelPrincipal({ porStatus: { RC: 2, EA: 1 }, porCategoria: { BURACO: 3 } }, [criar()]);
      expect(painel.total).toBe(3);
      expect(painel.porStatus).toEqual({ RC: 2, EA: 1, ED: 0, RS: 0, RU: 0 });
      expect(painel.porCategoria.LIXO).toBe(0);
      expect(painel.recentes[0].protocolo).toBe('SOS-2026-00042');
    });
  });

  it('distância entre dois pontos de Manaus (Haversine) em metros', () => {
    const d = distanciaEmMetros({ latitude: -3.1, longitude: -60.02 }, { latitude: -3.1, longitude: -60.0204 });
    expect(Math.round(d)).toBe(44);
  });
});
