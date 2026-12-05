package br.com.sosmanaus.app.entidade

import java.time.Duration
import java.time.Instant

/**
 * ENTIDADE E-NOTIFICAÇÃO (Diagrama de Classes de Entidades): `mensagem` e `idOcorrencia`.
 * Gerada pela API em notificar(protocolo, status) (SD10) a cada mudança de status (SD13).
 */
data class Notificacao(
    val id: String,
    /** Atributo `idOcorrencia`. */
    val ocorrenciaId: String,
    val protocolo: String,
    val status: StatusOcorrencia,
    val mensagem: String,
    val lida: Boolean,
    val criadoEm: Instant,
) {
    /** "agora", "há 5 min", "há 3 h", "há 2 dias" ou a data. */
    fun quando(agora: Instant = Instant.now()): String {
        val passou = Duration.between(criadoEm, agora)
        return when {
            passou.toMinutes() < 1 -> "agora"
            passou.toMinutes() < 60 -> "há ${passou.toMinutes()} min"
            passou.toHours() < 24 -> "há ${passou.toHours()} h"
            passou.toDays() < 7 -> if (passou.toDays() == 1L) "há 1 dia" else "há ${passou.toDays()} dias"
            else -> Ocorrencia.formatarData(criadoEm)
        }
    }
}
