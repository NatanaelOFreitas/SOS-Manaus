import { Perfil } from '../../usuarios/entidade/perfil';
import { Ator } from '../entidade/atores';
import { Categoria } from '../entidade/categoria';
import {
  AcessoOcorrenciaNegadoErro,
  ConfirmacaoRemocaoNecessariaErro,
  DescricaoInvalidaErro,
  OcorrenciaDuplicadaErro,
  OcorrenciaNaoEncontradaErro,
  TransicaoStatusInvalidaErro,
} from '../entidade/erros';
import { StatusOcorrencia } from '../entidade/status';
import { ArmazenadorFotosFalso, JPEG_MINIMO } from '../testes/armazenador-fotos-falso';
import { NotificacaoRepositorioEmMemoria } from '../testes/notificacao-repositorio-em-memoria';
import { NotificadorFalso } from '../testes/notificador-falso';
import { OcorrenciaRepositorioEmMemoria } from '../testes/ocorrencia-repositorio-em-memoria';
import { ComandoRegistrarOcorrencia, OcorrenciaControle } from './ocorrencia.controle';

/** Testes do CONTROLE C-OCORRÊNCIA (um bloco por diagrama de sequência), com portas falsas. */
describe('C-OCORRÊNCIA', () => {
  const maria: Ator = { id: 'c1', perfil: Perfil.CIDADAO };
  const joao: Ator = { id: 'c2', perfil: Perfil.CIDADAO };
  const gestor: Ator = { id: 'g1', perfil: Perfil.GESTOR };
  const admin: Ator = { id: 'a1', perfil: Perfil.ADMINISTRADOR };

  let repo: OcorrenciaRepositorioEmMemoria;
  let fotos: ArmazenadorFotosFalso;
  let controle: OcorrenciaControle;

  const registro = (extra: Partial<ComandoRegistrarOcorrencia> = {}): ComandoRegistrarOcorrencia => ({
    ator: maria,
    foto: { conteudo: JPEG_MINIMO, tipo: 'image/jpeg' },
    local: { latitude: -3.1, longitude: -60.02, bairro: 'Centro' },
    categoria: Categoria.BURACO,
    descricao: 'Buraco grande na Av. Eduardo Ribeiro',
    ...extra,
  });

  beforeEach(() => {
    repo = new OcorrenciaRepositorioEmMemoria();
    fotos = new ArmazenadorFotosFalso();
    controle = new OcorrenciaControle(repo, fotos, new NotificacaoRepositorioEmMemoria(repo), new NotificadorFalso());
  });

  describe('SD08 – Registrar ocorrência', () => {
    it('1.1.1.3 registrarOcorrencia: grava com status Recebido, foto guardada e protocolo gerado', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      expect(criada).toMatchObject({ status: StatusOcorrencia.RECEBIDO, foto: '/fotos/teste-1.jpg' });
      expect(criada.protocolo).toMatch(/^SOS-\d{4}-00001$/);
      expect(fotos.salvas).toHaveLength(1);
    });

    it('1.1.1.2 bloqueiaOcorrenciaRepetida: mesma categoria a menos de 50 m, ainda aberta', async () => {
      const primeira = await controle.processaRegistroOcorrencia(registro());
      const repetida = controle.processaRegistroOcorrencia(registro({ ator: joao, local: { latitude: -3.1, longitude: -60.0203 } }));
      await expect(repetida).rejects.toBeInstanceOf(OcorrenciaDuplicadaErro);
      await expect(repetida).rejects.toMatchObject({ protocoloExistente: primeira.protocolo });
      expect(fotos.salvas).toHaveLength(1); // a foto da duplicada nem é guardada
    });

    it('não é duplicada: outra categoria, longe, ou a anterior já encerrada', async () => {
      const primeira = await controle.processaRegistroOcorrencia(registro());
      await controle.processaRegistroOcorrencia(registro({ categoria: Categoria.ILUMINACAO }));
      await controle.processaRegistroOcorrencia(registro({ local: { latitude: -3.11, longitude: -60.02 } }));

      for (const status of [StatusOcorrencia.EM_ANALISE, StatusOcorrencia.RECUSADO]) {
        await controle.processaAtualizarOcorrencias({ ator: gestor, idOcorrencia: primeira.id, status });
      }
      await expect(controle.processaRegistroOcorrencia(registro())).resolves.toBeDefined();
    });

    it('RN02: dados inválidos não deixam foto órfã', async () => {
      await expect(controle.processaRegistroOcorrencia(registro({ descricao: 'curta' }))).rejects.toBeInstanceOf(DescricaoInvalidaErro);
      expect(fotos.salvas).toHaveLength(0);
    });

    it('ator: só cidadão registra', async () => {
      await expect(controle.processaRegistroOcorrencia(registro({ ator: gestor }))).rejects.toBeInstanceOf(AcessoOcorrenciaNegadoErro);
    });
  });

  describe('SD05 – Visualizar ocorrências (cidadão)', () => {
    it('1.1.1 visualizarOcorrenciasCidadao: só as do próprio cidadão, sem observação interna', async () => {
      await controle.processaRegistroOcorrencia(registro());
      await controle.processaRegistroOcorrencia(registro({ ator: joao, categoria: Categoria.LIXO }));
      const lista = await controle.processaVisualizarOcorrenciasCidadao(maria);
      expect(lista).toHaveLength(1);
      expect(lista[0]).not.toHaveProperty('observacaoInterna');
    });
  });

  describe('SD09 – Acompanhar status', () => {
    it('1.1.1 acompanharStatus(protocolo) → ReturnStatus com a linha do tempo', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      await controle.processaAtualizarOcorrencias({ ator: gestor, idOcorrencia: criada.id, status: StatusOcorrencia.EM_ANALISE });
      const acompanhamento = await controle.acessaAcompanharStatus(maria, criada.protocolo);
      expect(acompanhamento).toMatchObject({ status: 'EA', rotuloStatus: 'Em análise' });
      expect(acompanhamento.historico.map((h) => h.status)).toEqual(['RC', 'EA']);
    });

    it('protocolo de outro cidadão ou inexistente: não encontrada (a prefeitura vê qualquer um)', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      await expect(controle.acessaAcompanharStatus(joao, criada.protocolo)).rejects.toBeInstanceOf(OcorrenciaNaoEncontradaErro);
      await expect(controle.acessaAcompanharStatus(maria, 'SOS-1999-00001')).rejects.toBeInstanceOf(OcorrenciaNaoEncontradaErro);
      await expect(controle.acessaAcompanharStatus(gestor, criada.protocolo)).resolves.toBeDefined();
    });
  });

  describe('SD12 – Visualizar ocorrências (prefeitura) e SD14 – Buscar protocolo', () => {
    it('1.1.1 visualizarOcorrenciasPrefeitura com filtros da RN07', async () => {
      await controle.processaRegistroOcorrencia(registro());
      await controle.processaRegistroOcorrencia(registro({ categoria: Categoria.LIXO, local: { latitude: -3.05, longitude: -60.0, bairro: 'Flores' } }));
      expect(await controle.processaVisualizarOcorrenciasPrefeitura(gestor, {})).toHaveLength(2);
      expect(await controle.processaVisualizarOcorrenciasPrefeitura(gestor, { categoria: Categoria.LIXO })).toHaveLength(1);
      expect(await controle.processaVisualizarOcorrenciasPrefeitura(gestor, { bairro: 'centro' })).toHaveLength(1);
      expect(
        await controle.processaVisualizarOcorrenciasPrefeitura(gestor, { perto: { latitude: -3.1, longitude: -60.02, raioMetros: 200 } }),
      ).toHaveLength(1);
      await expect(controle.processaVisualizarOcorrenciasPrefeitura(maria, {})).rejects.toBeInstanceOf(AcessoOcorrenciaNegadoErro);
    });

    it('1.1.1 buscarProtocolo(protocolo, categoria)', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      expect(await controle.processaBuscarProtocolo(gestor, criada.protocolo)).toHaveLength(1);
      expect(await controle.processaBuscarProtocolo(gestor, criada.protocolo, Categoria.LIXO)).toHaveLength(0);
      expect(await controle.processaBuscarProtocolo(admin, undefined, Categoria.BURACO)).toHaveLength(1);
    });
  });

  describe('SD13 – Atualizar ocorrência', () => {
    it('1.1.1 atualizarOcorrencia(status) segue o Diagrama de Estados e é feita só pelo gestor', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      const atualizada = await controle.processaAtualizarOcorrencias({
        ator: gestor,
        idOcorrencia: criada.id,
        status: StatusOcorrencia.EM_ANALISE,
        observacaoInterna: 'Encaminhar à Seminf',
      });
      expect(atualizada).toMatchObject({ status: 'EA', observacaoInterna: 'Encaminhar à Seminf' });
      expect(repo.linha(criada.id)?.historico.at(-1)).toMatchObject({ status: 'EA', autorId: 'g1' });

      await expect(
        controle.processaAtualizarOcorrencias({ ator: gestor, idOcorrencia: criada.id, status: StatusOcorrencia.RESOLVIDO }),
      ).rejects.toBeInstanceOf(TransicaoStatusInvalidaErro);
      await expect(
        controle.processaAtualizarOcorrencias({ ator: admin, idOcorrencia: criada.id, status: StatusOcorrencia.EM_ATENDIMENTO }),
      ).rejects.toBeInstanceOf(AcessoOcorrenciaNegadoErro);
    });
  });

  describe('SD15 – Acessar painel principal', () => {
    it('1.1.1 acessarPainelPrincipal: totais e recentes', async () => {
      await controle.processaRegistroOcorrencia(registro());
      const painel = await controle.processaAcessarPainelPrincipal(gestor);
      expect(painel.total).toBe(1);
      expect(painel.porStatus.RC).toBe(1);
      expect(painel.recentes).toHaveLength(1);
    });
  });

  describe('SD16 – Remover ocorrências', () => {
    it('1.1.1 solicitaDelete sem confirmação; 1.1.1.1.1 removerOcorrencia com confirmação (lógica)', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      await expect(
        controle.processaRemoverOcorrencias({ ator: admin, idOcorrencia: criada.id, confirmacao: false }),
      ).rejects.toBeInstanceOf(ConfirmacaoRemocaoNecessariaErro);

      await controle.processaRemoverOcorrencias({ ator: admin, idOcorrencia: criada.id, confirmacao: true });
      expect(repo.linha(criada.id)).toMatchObject({ ativa: false, removidaPorId: 'a1' });
      expect(await controle.processaVisualizarOcorrenciasCidadao(maria)).toHaveLength(0);
      await expect(
        controle.processaRemoverOcorrencias({ ator: admin, idOcorrencia: criada.id, confirmacao: true }),
      ).rejects.toBeInstanceOf(OcorrenciaNaoEncontradaErro);
    });

    it('ator: só administrador remove', async () => {
      const criada = await controle.processaRegistroOcorrencia(registro());
      await expect(
        controle.processaRemoverOcorrencias({ ator: gestor, idOcorrencia: criada.id, confirmacao: true }),
      ).rejects.toBeInstanceOf(AcessoOcorrenciaNegadoErro);
    });
  });
});
