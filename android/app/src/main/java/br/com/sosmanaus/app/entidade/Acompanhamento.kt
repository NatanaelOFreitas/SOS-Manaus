package br.com.sosmanaus.app.entidade

import java.time.Instant

/** Uma transição do Diagrama de Estados, com a data em que aconteceu. */
data class RegistroStatus(val status: StatusOcorrencia, val data: Instant)

/** Uma linha da linha do tempo da tela de Detalhes. */
data class EtapaLinhaDoTempo(
    val status: StatusOcorrencia,
    /** Quando a ocorrência chegou nesta etapa; null = ainda não chegou. */
    val data: Instant?,
    val atual: Boolean,
) {
    val concluida: Boolean get() = data != null
}

/**
 * SD09 – resposta de acompanharStatus(protocolo) → ReturnStatus:
 * o status atual e o histórico de transições.
 */
data class Acompanhamento(
    val protocolo: String,
    val status: StatusOcorrencia,
    val historico: List<RegistroStatus>,
) {
    /**
     * Linha do tempo do protótipo: Recebido ↓ Em análise ↓ Em atendimento ↓ Resolvido.
     * Se a prefeitura recusou (EA → RU), a última etapa vira "Recusado" e o caminho para ali.
     */
    fun linhaDoTempo(): List<EtapaLinhaDoTempo> {
        val datas = historico.groupBy { it.status }.mapValues { (_, registros) -> registros.minOf { it.data } }
        val etapas = if (status == StatusOcorrencia.RU) {
            listOf(StatusOcorrencia.RC, StatusOcorrencia.EA, StatusOcorrencia.RU)
        } else {
            StatusOcorrencia.CAMINHO_FELIZ
        }
        return etapas.map { etapa -> EtapaLinhaDoTempo(etapa, datas[etapa], atual = etapa == status) }
    }
}
