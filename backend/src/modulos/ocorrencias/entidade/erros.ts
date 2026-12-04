import { ErroDominio } from '../../../compartilhado/entidade/erro-dominio';
import { ROTULO_STATUS, StatusOcorrencia } from './status';

/**
 * Erros de regra de negócio de E-OCORRÊNCIA.
 * Cada erro indica o diagrama e a mensagem de retorno correspondente.
 */

/**
 * SD08 1.1.1.2 bloqueiaOcorrenciaRepetida() → 1.1.1.2.1 identificadaOcorrenciaDuplicada()
 * → 1.1.1.2.1.1 mensagemOcorrenciaDuplicada(). Informa o protocolo já existente para o
 * cidadão poder acompanhá-lo (e, no futuro, confirmá-lo: RN05 / RFC_04).
 */
export class OcorrenciaDuplicadaErro extends ErroDominio {
  readonly codigo = 'OCORRENCIA_DUPLICADA';
  constructor(readonly protocoloExistente: string) {
    super(`Este problema já foi registrado no protocolo ${protocoloExistente}.`);
  }
}

/** SD09, SD13, SD14 e SD16: protocolo ou ocorrência inexistente (ou removida). */
export class OcorrenciaNaoEncontradaErro extends ErroDominio {
  readonly codigo = 'OCORRENCIA_NAO_ENCONTRADA';
  constructor() {
    super('Ocorrência não encontrada.');
  }
}

/** SD13 1.1.1 atualizarOcorrencia(status): a mudança não existe no Diagrama de Estados – Ocorrência. */
export class TransicaoStatusInvalidaErro extends ErroDominio {
  readonly codigo = 'TRANSICAO_STATUS_INVALIDA';
  constructor(de: StatusOcorrencia, para: StatusOcorrencia, permitidos: readonly StatusOcorrencia[]) {
    const opcoes = permitidos.map((s) => ROTULO_STATUS[s]).join(' ou ');
    super(
      permitidos.length
        ? `Uma ocorrência "${ROTULO_STATUS[de]}" só pode passar para ${opcoes}, e não para "${ROTULO_STATUS[para]}".`
        : `Uma ocorrência "${ROTULO_STATUS[de]}" já está encerrada e não muda mais de status.`,
    );
  }
}

/** Ator indevido para o caso de uso (Diagrama de Casos de Uso: Cidadão, Gestor Público, Administrador). */
export class AcessoOcorrenciaNegadoErro extends ErroDominio {
  readonly codigo = 'ACESSO_OCORRENCIA_NEGADO';
  constructor(mensagem = 'Você não tem permissão para esta operação.') {
    super(mensagem);
  }
}

/** SD16 1.1.1 solicitaDelete(): a remoção só acontece após a confirmação. */
export class ConfirmacaoRemocaoNecessariaErro extends ErroDominio {
  readonly codigo = 'CONFIRMACAO_NECESSARIA';
  constructor() {
    super('Confirme a remoção da ocorrência para continuar.');
  }
}

/** RN02: a foto é obrigatória e precisa ser uma imagem válida. */
export class FotoInvalidaErro extends ErroDominio {
  readonly codigo = 'FOTO_INVALIDA';
  constructor() {
    super('Envie uma foto do problema (JPEG, PNG ou WebP, até 5 MB).');
  }
}

/** RN02 / RFC_02: o local precisa ter coordenadas válidas. */
export class LocalInvalidoErro extends ErroDominio {
  readonly codigo = 'LOCAL_INVALIDO';
  constructor() {
    super('Informe uma localização válida (latitude e longitude).');
  }
}

/** RN02: a descrição precisa explicar o problema. */
export class DescricaoInvalidaErro extends ErroDominio {
  readonly codigo = 'DESCRICAO_INVALIDA';
  constructor() {
    super('Descreva o problema com 10 a 1000 caracteres.');
  }
}

/** SD06 / RN04: só se avalia a resolução de uma ocorrência Resolvida (RS). */
export class AvaliacaoNaoPermitidaErro extends ErroDominio {
  readonly codigo = 'AVALIACAO_NAO_PERMITIDA';
  constructor() {
    super('Só é possível avaliar uma ocorrência depois que ela for resolvida.');
  }
}

/** SD06: cada ocorrência recebe uma única avaliação. */
export class OcorrenciaJaAvaliadaErro extends ErroDominio {
  readonly codigo = 'OCORRENCIA_JA_AVALIADA';
  constructor() {
    super('Esta ocorrência já foi avaliada.');
  }
}

/** SD06 1.1.1.1 registrarSatisfacao(): o comentário é opcional, mas tem tamanho máximo. */
export class ComentarioInvalidoErro extends ErroDominio {
  readonly codigo = 'COMENTARIO_INVALIDO';
  constructor() {
    super('O comentário da avaliação pode ter no máximo 500 caracteres.');
  }
}

/** SD10: notificação inexistente ou de outro usuário. */
export class NotificacaoNaoEncontradaErro extends ErroDominio {
  readonly codigo = 'NOTIFICACAO_NAO_ENCONTRADA';
  constructor() {
    super('Notificação não encontrada.');
  }
}
