package br.com.sosmanaus.app.entidade

/**
 * Atributo `local` de E-OCORRÊNCIA: coordenadas do GPS (RFC_02) e, quando o
 * aparelho conseguir descobrir, endereço e bairro aproximados.
 */
data class Local(
    val latitude: Double,
    val longitude: Double,
    val endereco: String? = null,
    val bairro: String? = null,
) {
    val valido: Boolean
        get() = latitude in -90.0..90.0 && longitude in -180.0..180.0 && !(latitude == 0.0 && longitude == 0.0)

    /** Texto curto para os cartões: "Av. Eduardo Ribeiro, Centro", só o bairro, ou as coordenadas. */
    val descricao: String
        get() = listOfNotNull(endereco?.takeIf { it.isNotBlank() }, bairro?.takeIf { it.isNotBlank() })
            .joinToString(", ")
            .ifEmpty { "%.5f, %.5f".format(java.util.Locale.ROOT, latitude, longitude) }

    companion object {
        /** Centro de Manaus: ponto inicial do mapa quando o GPS ainda não respondeu. */
        val CENTRO_DE_MANAUS = Local(-3.1190, -60.0217)
    }
}
