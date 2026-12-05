package br.com.sosmanaus.app.entidade

import java.time.Instant

/**
 * Resultado de E-OCORRÊNCIA.acessarMapa(local) (SD11 1.1.1): um alfinete por ocorrência.
 * O mapa é público para os cidadãos, por isso não traz quem registrou nem a foto.
 */
data class MarcadorOcorrencia(
    val id: String,
    val protocolo: String,
    val latitude: Double,
    val longitude: Double,
    val bairro: String?,
    val categoria: Categoria,
    val status: StatusOcorrencia,
    val descricao: String,
    val criadoEm: Instant,
)

/** SD11: centro e raio da área visível do mapa (o `local` do diagrama). */
data class AreaMapa(val centro: Local, val raioMetros: Double) {
    /** A API aceita até 20 km de raio. */
    fun limitada(): AreaMapa = copy(raioMetros = raioMetros.coerceIn(RAIO_MINIMO_METROS, RAIO_MAXIMO_METROS))

    companion object {
        const val RAIO_MINIMO_METROS = 200.0
        const val RAIO_MAXIMO_METROS = 20_000.0
        val PADRAO = AreaMapa(Local.CENTRO_DE_MANAUS, 3_000.0)
    }
}
