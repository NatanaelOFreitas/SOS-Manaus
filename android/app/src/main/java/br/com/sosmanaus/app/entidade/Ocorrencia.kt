package br.com.sosmanaus.app.entidade

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * ENTIDADE E-OCORRÊNCIA como o cidadão a enxerga (visão `paraCidadao` da API:
 * sem a observação interna da prefeitura).
 */
data class Ocorrencia(
    val id: String,
    /** Atributo `protocolo` (RN01), ex.: SOS-2026-00042. */
    val protocolo: String,
    /** Endereço da foto na API, ex.: /fotos/<uuid>.jpg. */
    val foto: String,
    val local: Local,
    val categoria: Categoria,
    val descricao: String,
    val status: StatusOcorrencia,
    val criadoEm: Instant,
    val atualizadoEm: Instant,
    /** SD06: avaliação já feita pelo cidadão (fase 3). */
    val avaliacao: Avaliacao? = null,
    /** SD06 / RN04: Resolvida e ainda sem avaliação. */
    val podeSerAvaliada: Boolean = false,
) {
    val dataRegistro: String get() = formatarData(criadoEm)

    companion object {
        private val FORMATO_DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy")
        private val FORMATO_DATA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm")

        fun formatarData(instante: Instant, zona: ZoneId = ZoneId.systemDefault()): String =
            FORMATO_DATA.format(instante.atZone(zona))

        fun formatarDataHora(instante: Instant, zona: ZoneId = ZoneId.systemDefault()): String =
            FORMATO_DATA_HORA.format(instante.atZone(zona))
    }
}

/** ENTIDADE E-AVALIAÇÃO (SD06): "O problema foi realmente resolvido?" + comentário. */
data class Avaliacao(val satisfacao: Boolean, val comentario: String?, val criadoEm: Instant)
