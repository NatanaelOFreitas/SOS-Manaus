package br.com.sosmanaus.app.controle.portas

import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.Ocorrencia

/**
 * PORTA do C-OCORRÊNCIA para a API (rotas da fronteira F-OCORRÊNCIA do servidor).
 * Implementada na fronteira por `fronteira/api/OcorrenciaApiGateway`.
 * Todas lançam [FalhaApi].
 */
interface OcorrenciaGateway {
    /**
     * SD08 1: inserirRegistroOcorrencia(foto, local, categoria, descricao) → POST /ocorrencias.
     * Ocorrência repetida: FalhaApi CONFLITO, codigo OCORRENCIA_DUPLICADA, com protocoloExistente.
     */
    suspend fun registrar(nova: NovaOcorrencia): Ocorrencia

    /** SD05 1: solicitaVisualizarOcorrenciasCidadao() → GET /ocorrencias/minhas. */
    suspend fun listarMinhas(): List<Ocorrencia>

    /** SD09 1: solicitaAcompanharOcorrencias(protocolo) → GET /ocorrencias/protocolo/{protocolo}. */
    suspend fun acompanharStatus(protocolo: String): Acompanhamento
}
