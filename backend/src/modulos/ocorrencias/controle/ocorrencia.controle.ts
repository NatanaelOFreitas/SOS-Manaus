import {
  Ator,
  garantirAdministrador,
  garantirCidadao,
  garantirGestor,
  garantirPrefeitura,
} from '../entidade/atores';
import { Perfil } from '../../usuarios/entidade/perfil';
import { Categoria } from '../entidade/categoria';
import {
  ConfirmacaoRemocaoNecessariaErro,
  NotificacaoNaoEncontradaErro,
  OcorrenciaNaoEncontradaErro,
} from '../entidade/erros';
import { Local } from '../entidade/local';
import {
  AcompanhamentoStatus,
  Ocorrencia,
  OcorrenciaParaCidadao,
  OcorrenciaParaPrefeitura,
  PainelPrincipal,
  RAIO_OCORRENCIA_REPETIDA_METROS,
} from '../entidade/ocorrencia';
import { FiltrosOcorrencia, OcorrenciaRepositorio } from '../entidade/ocorrencia.repositorio';
import { DadosNotificacao, NovaNotificacao } from '../entidade/notificacao';
import { NotificacaoRepositorio } from '../entidade/notificacao.repositorio';
import { StatusOcorrencia } from '../entidade/status';
import { ArmazenadorFotos, FotoRecebida } from './portas/armazenador-fotos';
import { Notificador } from './portas/notificador';

/**
 * SD08 1.1: processaRegistroOcorrencia(foto, local, categoria, descricao, observacaoInterna, protocolo).
 * `observacaoInterna` e `protocolo` não vêm do cidadão: o protocolo é gerado pelo
 * sistema (RN01) e a observação interna é do gestor (SD13).
 */
export interface ComandoRegistrarOcorrencia {
  ator: Ator;
  foto: FotoRecebida;
  local: Local;
  categoria: Categoria;
  descricao: string;
}

/** SD13 1.1: processaAtualizarOcorrencias(status). */
export interface ComandoAtualizarOcorrencia {
  ator: Ator;
  idOcorrencia: string;
  status?: StatusOcorrencia;
  observacaoInterna?: string | null;
}

/** SD06 1.1 avaliarResolucao(): "O problema foi realmente resolvido?" + comentário opcional. */
export interface ComandoAvaliarResolucao {
  ator: Ator;
  idOcorrencia: string;
  satisfacao: boolean;
  comentario?: string | null;
}

/** Quantas notificações a caixa do app mostra. */
const LIMITE_NOTIFICACOES = 50;

/** SD16 1.1 processaRemoverOcorrencias() + 1.1.1.1 confirmarDelete(). */
export interface ComandoRemoverOcorrencia {
  ator: Ator;
  idOcorrencia: string;
  confirmacao: boolean;
}

/**
 * CONTROLE C-OCORRÊNCIA (Diagrama de Classes Geral).
 *
 * Casos de uso (um método por diagrama de sequência):
 *   UC08 Registrar ocorrência ............ SD08 processaRegistroOcorrencia
 *   UC05 Visualizar ocorrências (cidadão)  SD05 processaVisualizarOcorrenciasCidadao
 *   UC06 Avaliar resolução ............... SD06 avaliarResolucao (chamado por F-CIDADÃO)
 *   UC09 Acompanhar status ............... SD09 acessaAcompanharStatus
 *   UC10 Receber notificação ............. SD10 processaReceberNotificacao
 *   UC12 Visualizar ocorrências (prefeit.) SD12 processaVisualizarOcorrenciasPrefeitura
 *   UC13 Atualizar ocorrência ............ SD13 processaAtualizarOcorrencias
 *   UC14 Buscar protocolo ................ SD14 processaBuscarProtocolo
 *   UC15 Acessar painel principal ........ SD15 processaAcessarPainelPrincipal
 *   UC16 Remover ocorrências ............. SD16 processaRemoverOcorrencias
 *
 * Coordena a fronteira F-OCORRÊNCIA e a entidade E-OCORRÊNCIA. Não conhece HTTP
 * (fronteira) nem Prisma, PostGIS ou disco (infraestrutura, pelas portas).
 */
export class OcorrenciaControle {
  constructor(
    private readonly ocorrencias: OcorrenciaRepositorio,
    private readonly fotos: ArmazenadorFotos,
    private readonly notificacoes: NotificacaoRepositorio,
    private readonly notificador: Notificador,
  ) {}

  /**
   * SD08 – Registrar ocorrência (ator: Cidadão).
   * 1.1       processaRegistroOcorrencia(...)                      ← fronteira F-OCORRÊNCIA
   * 1.1.1     processarRegistroOcorrencia()                        → E-OCORRÊNCIA
   * 1.1.1.1   listaOcorrencias = getListaLocalCategoriaDescricaoOcorrencias()
   * 1.1.1.2   [input IN listaOcorrencias] bloqueiaOcorrenciaRepetida()
   * 1.1.1.2.1 identificadaOcorrenciaDuplicada() → 1.1.1.2.1.1 mensagemOcorrenciaDuplicada()
   * 1.1.1.3   [input NOT IN listaOcorrencias] registrarOcorrencia()
   */
  async processaRegistroOcorrencia(comando: ComandoRegistrarOcorrencia): Promise<OcorrenciaParaCidadao> {
    garantirCidadao(comando.ator);

    // 1.1.1.1 getListaLocalCategoriaDescricaoOcorrencias
    const listaOcorrencias = await this.ocorrencias.listarAbertasProximas(
      comando.categoria,
      comando.local,
      RAIO_OCORRENCIA_REPETIDA_METROS,
    );

    // 1.1.1.2 bloqueiaOcorrenciaRepetida (→ 1.1.1.2.1 identificadaOcorrenciaDuplicada)
    Ocorrencia.bloqueiaOcorrenciaRepetida(listaOcorrencias);

    // 1.1.1.3 registrarOcorrencia: a entidade confere os dados (RN02) antes de a foto ser guardada
    Ocorrencia.validarRegistro(comando);
    const foto = await this.fotos.salvar(comando.foto);
    const nova = Ocorrencia.registrarOcorrencia({
      cidadaoId: comando.ator.id,
      foto,
      local: comando.local,
      categoria: comando.categoria,
      descricao: comando.descricao,
    });
    const criada = await this.ocorrencias.criar(nova);

    // A fronteira responde com o protocolo gerado (RN01)
    return criada.paraCidadao();
  }

  /**
   * SD05 – Visualizar ocorrências (ator: Cidadão).
   * 1.1     processaVisualizarOcorrenciasCidadadao() [sic no diagrama] ← fronteira F-OCORRÊNCIA
   * 1.1.1   visualizarOcorrenciasCidadao()                            → E-OCORRÊNCIA
   */
  async processaVisualizarOcorrenciasCidadao(ator: Ator): Promise<OcorrenciaParaCidadao[]> {
    garantirCidadao(ator);
    const lista = await this.ocorrencias.listarDoCidadao(ator.id); // 1.1.1
    return lista.map((o) => o.paraCidadao());
  }

  /**
   * SD09 – Acompanhar status das ocorrências.
   * 1       solicitaAcompanharOcorrencias(protocolo)
   * 1.1     acessaAcompanharStatus(protocolo)   ← fronteira F-OCORRÊNCIA
   * 1.1.1   acompanharStatus(protocolo)         → E-OCORRÊNCIA → ReturnStatus
   * 1.1.2   mostrarStatus(status)               → a fronteira devolve o status
   *
   * O cidadão acompanha as próprias ocorrências; a prefeitura acompanha qualquer uma.
   */
  async acessaAcompanharStatus(ator: Ator, protocolo: string): Promise<AcompanhamentoStatus> {
    const ocorrencia = await this.buscarPeloProtocolo(protocolo);
    // Ocorrência de outro cidadão responde "não encontrada", para não revelar que o protocolo existe.
    // Exceção: quem pediu para receber as notificações dela (SD10) também acompanha.
    const podeVer =
      ocorrencia && (ocorrencia.pertenceA(ator.id) || ocorrencia.recebeNotificacoesDe(ator.id) || ator.perfil !== Perfil.CIDADAO);
    if (!ocorrencia || !podeVer) throw new OcorrenciaNaoEncontradaErro();
    return ocorrencia.acompanharStatus(); // 1.1.1 → ReturnStatus
  }

  /**
   * SD12 – Visualizar ocorrências (ator: Gestor Público).
   * 1.1     processaVisualizarOcorrenciasPrefeitura()   ← fronteira F-OCORRÊNCIA
   * 1.1.1   visualizarOcorrenciasPrefeitura()           → E-OCORRÊNCIA
   * Filtros por categoria, status e localização (RN07).
   */
  async processaVisualizarOcorrenciasPrefeitura(ator: Ator, filtros: FiltrosOcorrencia): Promise<OcorrenciaParaPrefeitura[]> {
    garantirPrefeitura(ator);
    const lista = await this.ocorrencias.listarParaPrefeitura(filtros); // 1.1.1
    return lista.map((o) => o.paraPrefeitura());
  }

  /**
   * SD13 – Atualizar ocorrência (ator: Gestor Público).
   * 1.1     processaAtualizarOcorrencias(status)   ← fronteira F-OCORRÊNCIA
   * 1.1.1   atualizarOcorrencia(status)            → E-OCORRÊNCIA (aplica o Diagrama de Estados)
   */
  async processaAtualizarOcorrencias(comando: ComandoAtualizarOcorrencia): Promise<OcorrenciaParaPrefeitura> {
    garantirGestor(comando.ator);
    const ocorrencia = await this.ocorrencias.buscarPorId(comando.idOcorrencia);
    if (!ocorrencia?.ativa) throw new OcorrenciaNaoEncontradaErro();

    // 1.1.1 atualizarOcorrencia(status)
    ocorrencia.atualizarOcorrencia({
      status: comando.status,
      observacaoInterna: comando.observacaoInterna,
      gestorId: comando.ator.id,
    });
    await this.ocorrencias.salvar(ocorrencia);

    // SD10 1.1.1.1 notificar(protocolo, status): a mudança de status avisa quem acompanha (RFA_05)
    await this.enviarPush(ocorrencia.notificacoesGeradas());
    return ocorrencia.paraPrefeitura();
  }

  /**
   * SD06 – Avaliar resolução (ator: Cidadão).
   * 1       avaliarResolucao()        Cidadão → F-CIDADÃO
   * 1.1     avaliarResolucao()        ← fronteira F-CIDADÃO
   * 1.1.1   avaliarResolucao()        → E-OCORRÊNCIA (RN04: só Resolvida, uma vez)
   * 1.1.1.1 registrarSatisfacao()     → E-AVALIAÇÃO
   * Só o cidadão que registrou a ocorrência a avalia; para os outros ela "não existe".
   */
  async avaliarResolucao(comando: ComandoAvaliarResolucao): Promise<OcorrenciaParaCidadao> {
    garantirCidadao(comando.ator);
    const ocorrencia = await this.ocorrencias.buscarPorId(comando.idOcorrencia);
    if (!ocorrencia?.ativa || !ocorrencia.pertenceA(comando.ator.id)) throw new OcorrenciaNaoEncontradaErro();

    ocorrencia.avaliarResolucao({ cidadaoId: comando.ator.id, satisfacao: comando.satisfacao, comentario: comando.comentario }); // 1.1.1
    await this.ocorrencias.salvar(ocorrencia);
    return ocorrencia.paraCidadao();
  }

  /**
   * SD10 – Receber notificação (ator: Usuário do app = Cidadão).
   * 1       solicitarReceberNotificacao(protocolo)    Usuário do app → F-OCORRÊNCIA
   * 1.1     processaReceberNotificacao(protocolo)     ← fronteira F-OCORRÊNCIA
   * 1.1.1   definirReceberNotificacao(protocolo)      → E-OCORRÊNCIA
   * 1.1.1.1 notificar(protocolo, status)              → E-NOTIFICAÇÃO
   *
   * Qualquer cidadão que tenha o protocolo pode acompanhar a ocorrência — é o que o
   * app oferece quando o registro é bloqueado como duplicado (SD08, RN05).
   * Devolve a notificação com o status atual, ou null se o usuário já recebia.
   */
  async processaReceberNotificacao(ator: Ator, protocolo: string): Promise<NovaNotificacao | null> {
    garantirCidadao(ator);
    const ocorrencia = await this.buscarPeloProtocolo(protocolo);
    if (!ocorrencia) throw new OcorrenciaNaoEncontradaErro();

    const notificacao = ocorrencia.definirReceberNotificacao(ator.id); // 1.1.1 → 1.1.1.1
    if (notificacao) {
      await this.ocorrencias.salvar(ocorrencia);
      await this.enviarPush([notificacao]);
    }
    return notificacao;
  }

  /**
   * SD10 (lado do recebimento): a caixa de notificações do app.
   * O app lê aqui o que o push entregou — e o que não chegou por push.
   */
  async processaListarNotificacoes(ator: Ator): Promise<DadosNotificacao[]> {
    garantirCidadao(ator);
    return this.notificacoes.listarDoUsuario(ator.id, LIMITE_NOTIFICACOES);
  }

  /** SD10: o usuário abriu a notificação. */
  async processaMarcarNotificacaoLida(ator: Ator, idNotificacao: string): Promise<void> {
    garantirCidadao(ator);
    if (!(await this.notificacoes.marcarComoLida(idNotificacao, ator.id))) throw new NotificacaoNaoEncontradaErro();
  }

  /**
   * SD14 – Buscar protocolo (ator: Gestor Público).
   * 1.1     processaBuscarProtocolo(protocolo, categoria)   ← fronteira F-OCORRÊNCIA
   * 1.1.1   buscarProtocolo(protocolo, categoria)           → E-OCORRÊNCIA
   * Com protocolo: no máximo uma ocorrência. Com categoria: refina (ou lista) por categoria.
   */
  async processaBuscarProtocolo(ator: Ator, protocolo?: string, categoria?: Categoria): Promise<OcorrenciaParaPrefeitura[]> {
    garantirPrefeitura(ator);
    if (protocolo !== undefined) {
      const ocorrencia = await this.buscarPeloProtocolo(protocolo);
      if (!ocorrencia || (categoria && ocorrencia.categoria !== categoria)) return [];
      return [ocorrencia.paraPrefeitura()];
    }
    return (await this.ocorrencias.listarParaPrefeitura({ categoria })).map((o) => o.paraPrefeitura());
  }

  /**
   * SD15 – Acessar painel principal (ator: Gestor Público).
   * 1.1     processaAcessarPainelPrincipal()   ← fronteira F-OCORRÊNCIA
   * 1.1.1   acessarPainelPrincipal()           → E-OCORRÊNCIA
   */
  async processaAcessarPainelPrincipal(ator: Ator): Promise<PainelPrincipal> {
    garantirPrefeitura(ator);
    const [contagem, recentes] = await Promise.all([
      this.ocorrencias.contar(),
      this.ocorrencias.listarParaPrefeitura({ limite: 5 }),
    ]);
    return Ocorrencia.acessarPainelPrincipal(contagem, recentes); // 1.1.1
  }

  /**
   * SD16 – Remover ocorrências (ator: Administrador).
   * 1.1         processaRemoverOcorrencias()   ← fronteira F-OCORRÊNCIA
   * 1.1.1       solicitaDelete()               → sem confirmação, pede para confirmar
   * 1.1.1.1     confirmarDelete()
   * 1.1.1.1.1   removerOcorrencia()            → E-OCORRÊNCIA (remoção lógica)
   * 1.1.1.1.2   mensagemDelete()               → a fronteira responde com sucesso
   */
  async processaRemoverOcorrencias(comando: ComandoRemoverOcorrencia): Promise<void> {
    garantirAdministrador(comando.ator);
    const ocorrencia = await this.ocorrencias.buscarPorId(comando.idOcorrencia);
    if (!ocorrencia?.ativa) throw new OcorrenciaNaoEncontradaErro();

    // 1.1.1 solicitaDelete
    if (!comando.confirmacao) throw new ConfirmacaoRemocaoNecessariaErro();

    // 1.1.1.1 confirmarDelete → 1.1.1.1.1 removerOcorrencia
    ocorrencia.removerOcorrencia(comando.ator.id);
    await this.ocorrencias.salvar(ocorrencia);
  }

  /**
   * Entrega por push (porta Notificador). As notificações já estão gravadas,
   * então uma falha no push não desfaz a operação: o app as encontra em GET /notificacoes.
   */
  private async enviarPush(notificacoes: NovaNotificacao[]): Promise<void> {
    if (notificacoes.length === 0) return;
    try {
      await this.notificador.enviar(notificacoes);
    } catch (erro) {
      console.error('Falha ao enviar notificações por push:', erro);
    }
  }

  /** SD09 / SD14: converte o protocolo digitado no número da ocorrência e confere o ano. */
  private async buscarPeloProtocolo(protocolo: string): Promise<Ocorrencia | null> {
    const lido = Ocorrencia.lerProtocolo(protocolo);
    if (!lido) return null;
    const ocorrencia = await this.ocorrencias.buscarPorNumero(lido.numero);
    return ocorrencia?.protocolo === Ocorrencia.formatarProtocolo(lido.ano, lido.numero) ? ocorrencia : null;
  }
}
