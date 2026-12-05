package br.com.sosmanaus.app.entidade

/**
 * ENTIDADE E-AVALIAÇÃO no momento do envio (UC06 / SD06 registrarSatisfacao()).
 * "O problema foi realmente resolvido?" (`satisfacao`) + comentário opcional.
 * RN04 (só ocorrência Resolvida, uma vez) é conferida pela ocorrência e de novo pela API.
 */
data class NovaAvaliacao(val satisfacao: Boolean? = null, val comentario: String = "") {

    fun validar(ocorrencia: Ocorrencia): String? = when {
        !ocorrencia.podeSerAvaliada && ocorrencia.avaliacao != null -> "Esta ocorrência já foi avaliada."
        ocorrencia.status != StatusOcorrencia.RS -> "Só é possível avaliar depois que o problema for resolvido."
        satisfacao == null -> "Responda se o problema foi realmente resolvido."
        comentario.trim().length > COMENTARIO_MAXIMO -> "O comentário pode ter no máximo $COMENTARIO_MAXIMO caracteres."
        else -> null
    }

    val comentarioOuNulo: String? get() = comentario.trim().ifEmpty { null }

    companion object {
        const val COMENTARIO_MAXIMO = 500
    }
}
