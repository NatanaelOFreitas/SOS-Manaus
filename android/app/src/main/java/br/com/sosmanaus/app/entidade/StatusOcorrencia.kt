package br.com.sosmanaus.app.entidade

/**
 * Atributo `status` de E-OCORRÊNCIA, com os códigos do Diagrama de Estados – Ocorrência:
 * RC → EA → ED → RS (caminho feliz) e EA → RU (recusada). RS e RU são estados finais.
 */
enum class StatusOcorrencia(val rotulo: String) {
    RC("Recebido"),
    EA("Em análise"),
    ED("Em atendimento"),
    RS("Resolvido"),
    RU("Recusado");

    val final: Boolean get() = this == RS || this == RU

    companion object {
        fun deCodigo(codigo: String): StatusOcorrencia = valueOf(codigo)

        /** Etapas mostradas na linha do tempo do protótipo (Recebido ↓ Em análise ↓ Em atendimento ↓ Resolvido). */
        val CAMINHO_FELIZ = listOf(RC, EA, ED, RS)
    }
}
