package br.com.sosmanaus.app.controle.portas

import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.NovaAvaliacao
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.Notificacao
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

    /**
     * SD06 1: avaliarResolucao() → POST /cidadaos/me/ocorrencias/{id}/avaliacao (rota de F-CIDADÃO,
     * que chama o C-OCORRÊNCIA no servidor). Devolve a ocorrência já com a avaliação.
     */
    suspend fun avaliarResolucao(idOcorrencia: String, avaliacao: NovaAvaliacao): Ocorrencia

    /**
     * SD10 1: solicitarReceberNotificacao(protocolo) → POST /ocorrencias/protocolo/{protocolo}/notificacoes.
     * @return true se passou a receber agora; false se já recebia.
     */
    suspend fun receberNotificacoes(protocolo: String): Boolean

    /** SD10 (recebimento): caixa de notificações → GET /notificacoes. */
    suspend fun listarNotificacoes(): List<Notificacao>

    /** SD10 (recebimento): PATCH /notificacoes/{id}/lida. */
    suspend fun marcarNotificacaoLida(id: String)
}
