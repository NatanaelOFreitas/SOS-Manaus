import { Perfil } from '../../usuarios/entidade/perfil';
import { Ator } from '../entidade/atores';
import { Categoria } from '../entidade/categoria';
import {
  AcessoOcorrenciaNegadoErro,
  AvaliacaoNaoPermitidaErro,
  NotificacaoNaoEncontradaErro,
  OcorrenciaJaAvaliadaErro,
  OcorrenciaNaoEncontradaErro,
} from '../entidade/erros';
import { StatusOcorrencia } from '../entidade/status';
import { ArmazenadorFotosFalso, JPEG_MINIMO } from '../testes/armazenador-fotos-falso';
import { NotificacaoRepositorioEmMemoria } from '../testes/notificacao-repositorio-em-memoria';
import { NotificadorFalso } from '../testes/notificador-falso';
import { OcorrenciaRepositorioEmMemoria } from '../testes/ocorrencia-repositorio-em-memoria';
import { MapaControle } from './mapa.controle';
import { OcorrenciaControle } from './ocorrencia.controle';

const { EM_ANALISE: EA, EM_ATENDIMENTO: ED, RESOLVIDO: RS, RECUSADO: RU } = StatusOcorrencia;

/** Testes de C-OCORRÊNCIA (SD06, SD10) e C-MAPA (SD11) com portas falsas. */
describe('Fase 4 – controles', () => {
  const maria: Ator = { id: 'c1', perfil: Perfil.CIDADAO };
  const joao: Ator = { id: 'c2', perfil: Perfil.CIDADAO };
  const gestor: Ator = { id: 'g1', perfil: Perfil.GESTOR };

  let repo: OcorrenciaRepositorioEmMemoria;
  let notificador: NotificadorFalso;
  let controle: OcorrenciaControle;
  let mapa: MapaControle;

  beforeEach(() => {
    repo = new OcorrenciaRepositorioEmMemoria();
    notificador = new NotificadorFalso();
    controle = new OcorrenciaControle(repo, new ArmazenadorFotosFalso(), new NotificacaoRepositorioEmMemoria(repo), notificador);
    mapa = new MapaControle(repo);
  });

  const registrar = (extra: { latitude?: number; longitude?: number; categoria?: Categoria } = {}) =>
    controle.processaRegistroOcorrencia({
      ator: maria,
      foto: { conteudo: JPEG_MINIMO, tipo: 'image/jpeg' },
      local: { latitude: extra.latitude ?? -3.1, longitude: extra.longitude ?? -60.02, bairro: 'Centro' },
      categoria: extra.categoria ?? Categoria.BURACO,
      descricao: 'Buraco grande na Av. Eduardo Ribeiro',
    });
  const mudar = (id: string, ...status: StatusOcorrencia[]) =>
    status.reduce(
      (anterior, s) => anterior.then(() => controle.processaAtualizarOcorrencias({ ator: gestor, idOcorrencia: id, status: s })),
      Promise.resolve() as Promise<unknown>,
    );

  describe('SD06 – Avaliar resolução', () => {
    it('o dono avalia a ocorrência Resolvida e a avaliação fica gravada', async () => {
      const { id } = await registrar();
      await mudar(id, EA, ED, RS);

      const avaliada = await controle.avaliarResolucao({ ator: maria, idOcorrencia: id, satisfacao: true, comentario: 'Rápido!' });
      expect(avaliada.avaliacao).toMatchObject({ satisfacao: true, comentario: 'Rápido!' });
      expect(repo.linha(id)?.avaliacao).toMatchObject({ cidadaoId: 'c1', satisfacao: true });
    });

    it('RN04: antes de Resolvida não avalia; depois, só uma vez', async () => {
      const { id } = await registrar();
      await expect(controle.avaliarResolucao({ ator: maria, idOcorrencia: id, satisfacao: true })).rejects.toThrow(AvaliacaoNaoPermitidaErro);
      await mudar(id, EA, ED, RS);
      await controle.avaliarResolucao({ ator: maria, idOcorrencia: id, satisfacao: false });
      await expect(controle.avaliarResolucao({ ator: maria, idOcorrencia: id, satisfacao: true })).rejects.toThrow(OcorrenciaJaAvaliadaErro);
    });

    it('outro cidadão não avalia (a ocorrência "não existe" para ele); gestor não é o ator', async () => {
      const { id } = await registrar();
      await mudar(id, EA, ED, RS);
      await expect(controle.avaliarResolucao({ ator: joao, idOcorrencia: id, satisfacao: true })).rejects.toThrow(OcorrenciaNaoEncontradaErro);
      await expect(controle.avaliarResolucao({ ator: gestor, idOcorrencia: id, satisfacao: true })).rejects.toThrow(AcessoOcorrenciaNegadoErro);
    });
  });

  describe('SD10 – Receber notificação', () => {
    it('quem registrou é notificado a cada mudança de status (SD13) e o push é enviado', async () => {
      const { id } = await registrar();
      await mudar(id, EA, ED);

      const caixa = await controle.processaListarNotificacoes(maria);
      expect(caixa.map((n) => n.status)).toEqual([ED, EA]); // mais recentes primeiro
      expect(notificador.enviadas.map((n) => n.mensagem)).toEqual([
        expect.stringMatching(/está em análise\.$/),
        expect.stringMatching(/está em atendimento\.$/),
      ]);
    });

    it('1.1 processaReceberNotificacao(protocolo): outro cidadão passa a acompanhar pelo protocolo', async () => {
      const { id, protocolo } = await registrar();

      const notificacao = await controle.processaReceberNotificacao(joao, protocolo);
      expect(notificacao).toMatchObject({ usuarioId: 'c2', protocolo, status: StatusOcorrencia.RECEBIDO });
      expect(await controle.processaReceberNotificacao(joao, `#${protocolo}`)).toBeNull(); // não duplica

      // SD09: agora João também acompanha o status
      await expect(controle.acessaAcompanharStatus(joao, protocolo)).resolves.toMatchObject({ protocolo });

      await mudar(id, EA);
      expect((await controle.processaListarNotificacoes(joao)).map((n) => n.status)).toEqual([EA, StatusOcorrencia.RECEBIDO]);
    });

    it('protocolo inexistente → não encontrada; gestor não é o ator', async () => {
      const { protocolo } = await registrar();
      await expect(controle.processaReceberNotificacao(joao, 'SOS-2026-99999')).rejects.toThrow(OcorrenciaNaoEncontradaErro);
      await expect(controle.processaReceberNotificacao(gestor, protocolo)).rejects.toThrow(AcessoOcorrenciaNegadoErro);
    });

    it('falha no push não desfaz a atualização: a notificação continua na caixa', async () => {
      const { id } = await registrar();
      notificador.falhar = true;
      jest.spyOn(console, 'error').mockImplementation(() => undefined);

      await mudar(id, EA);
      expect(repo.linha(id)?.status).toBe(EA);
      expect(await controle.processaListarNotificacoes(maria)).toHaveLength(1);
    });

    it('marca como lida só a própria notificação', async () => {
      const { id } = await registrar();
      await mudar(id, EA);
      const [notificacao] = await controle.processaListarNotificacoes(maria);

      await expect(controle.processaMarcarNotificacaoLida(joao, notificacao.id)).rejects.toThrow(NotificacaoNaoEncontradaErro);
      await controle.processaMarcarNotificacaoLida(maria, notificacao.id);
      expect((await controle.processaListarNotificacoes(maria))[0].lida).toBe(true);
    });
  });

  describe('SD11 – Ver mapa', () => {
    it('1.1 processaVisualizarMapa(local) devolve só o que está no raio, sem as recusadas', async () => {
      const perto = await registrar();
      const recusada = await registrar({ categoria: Categoria.LIXO });
      await mudar(recusada.id, EA, RU);
      await registrar({ latitude: -3.2, longitude: -60.1 }); // ~13 km

      const marcadores = await mapa.processaVisualizarMapa(joao, { latitude: -3.1, longitude: -60.02, raioMetros: 2000 });
      expect(marcadores.map((m) => m.protocolo)).toEqual([perto.protocolo]);
    });

    it('filtro de status mostra as recusadas quando pedido', async () => {
      const recusada = await registrar();
      await mudar(recusada.id, EA, RU);
      const marcadores = await mapa.processaVisualizarMapa(joao, { latitude: -3.1, longitude: -60.02, raioMetros: 2000 }, { status: RU });
      expect(marcadores.map((m) => m.id)).toEqual([recusada.id]);
    });

    it('ator do SD11 é o usuário do app', async () => {
      await expect(mapa.processaVisualizarMapa(gestor, { latitude: -3.1, longitude: -60.02, raioMetros: 2000 })).rejects.toThrow(
        AcessoOcorrenciaNegadoErro,
      );
    });
  });
});
