package br.com.sosmanaus.app.controle.portas

/**
 * Falha de uma chamada à API, já traduzida pela fronteira (sem nada de HTTP).
 *
 * `codigo` é o código do erro de domínio que a API devolve (por exemplo
 * `EMAIL_JA_CADASTRADO` no SD04 ou `OCORRENCIA_DUPLICADA` no SD08), para o
 * controle decidir o que fazer sem depender do texto da mensagem.
 */
class FalhaApi(
    val tipo: TipoFalhaApi,
    mensagem: String,
    val codigo: String? = null,
    /** SD08: protocolo da ocorrência já registrada, quando a API recusa uma duplicada. */
    val protocoloExistente: String? = null,
) : Exception(mensagem)

enum class TipoFalhaApi {
    /** 400 / 422: dados recusados pela API. */
    DADOS_INVALIDOS,

    /** 401: token ausente, vencido ou de conta removida. */
    SESSAO_EXPIRADA,

    /** 403: perfil sem permissão para o caso de uso. */
    ACESSO_NEGADO,

    /** 404 */
    NAO_ENCONTRADO,

    /** 409: regra de negócio (login repetido, ocorrência duplicada, transição inválida...). */
    CONFLITO,

    /** 429 */
    MUITAS_TENTATIVAS,

    /** Sem internet ou API fora do ar. */
    SEM_CONEXAO,

    INESPERADA,
}
