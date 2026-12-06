package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.NovaAvaliacao
import br.com.sosmanaus.app.entidade.Ocorrencia
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class DetalheUiState(
    /** null quando a ocorrência é de outro cidadão (só o acompanhamento é visível). */
    val ocorrencia: Ocorrencia? = null,
    /** SD09 ReturnStatus: status atual + transições com data. */
    val acompanhamento: Acompanhamento? = null,
    val protocolo: String? = null,
    val carregando: Boolean = true,
    val erro: String? = null,
    /** SD06: formulário "O problema foi realmente resolvido?". */
    val avaliacao: NovaAvaliacao = NovaAvaliacao(),
    val enviandoAvaliacao: Boolean = false,
    val erroAvaliacao: String? = null,
    val avaliacaoEnviada: Boolean = false,
) {
    /** Ocorrência que o cidadão acompanha pelo SD10, mas que outra pessoa registrou. */
    val deOutroCidadao: Boolean get() = ocorrencia == null && acompanhamento != null
}

/**
 * Estado da tela "Detalhes da ocorrência".
 *   UC09 / SD09 Acompanhar status: dados da ocorrência + linha do tempo (acompanharStatus).
 *   UC06 / SD06 Avaliar resolução: quando a ocorrência está Resolvida e ainda sem avaliação.
 *
 * Abre pelo id (ocorrência do próprio cidadão) ou pelo protocolo (notificação de uma
 * ocorrência que ele acompanha, SD10).
 */
class DetalheControle(
    private val idOcorrencia: String?,
    private val ocorrencias: OcorrenciaControle,
    private val protocolo: String? = null,
) : ViewModel() {

    private val _ui = MutableStateFlow(DetalheUiState(ocorrencia = encontrar(), protocolo = protocolo))
    val ui: StateFlow<DetalheUiState> = _ui.asStateFlow()

    init {
        atualizar()
    }

    private fun encontrar(): Ocorrencia? =
        idOcorrencia?.let { ocorrencias.buscarNaLista(it) } ?: protocolo?.let { ocorrencias.buscarPeloProtocolo(it) }

    fun atualizar() {
        _ui.update { it.copy(carregando = true, erro = null) }
        viewModelScope.launch {
            // Aberta por um link (registro, notificação), pode não estar na lista ainda
            var ocorrencia = encontrar()
            if (ocorrencia == null) {
                ocorrencias.processaVisualizarOcorrenciasCidadao()
                ocorrencia = encontrar()
            }
            val protocoloAlvo = ocorrencia?.protocolo ?: protocolo
            if (protocoloAlvo == null) {
                _ui.update { it.copy(carregando = false, erro = "Ocorrência não encontrada.") }
                return@launch
            }

            // SD09 1.1 acessaAcompanharStatus(protocolo)
            val acompanhamento = ocorrencias.acessaAcompanharStatus(protocoloAlvo)
            _ui.update {
                it.copy(
                    ocorrencia = ocorrencia,
                    protocolo = protocoloAlvo,
                    acompanhamento = acompanhamento.getOrNull() ?: it.acompanhamento,
                    carregando = false,
                    erro = acompanhamento.exceptionOrNull()?.message
                        ?: if (ocorrencia == null && acompanhamento.isFailure) "Ocorrência não encontrada." else null,
                )
            }
        }
    }

    // ---------------------------------------------------------- SD06 – Avaliar resolução

    fun aoResponderResolvido(satisfacao: Boolean) =
        _ui.update { it.copy(avaliacao = it.avaliacao.copy(satisfacao = satisfacao), erroAvaliacao = null) }

    fun aoAlterarComentario(texto: String) =
        _ui.update { it.copy(avaliacao = it.avaliacao.copy(comentario = texto.take(NovaAvaliacao.COMENTARIO_MAXIMO)), erroAvaliacao = null) }

    /** SD06 1: avaliarResolucao(). */
    fun enviarAvaliacao() {
        val atual = _ui.value
        val ocorrencia = atual.ocorrencia ?: return
        if (atual.enviandoAvaliacao) return
        _ui.update { it.copy(enviandoAvaliacao = true, erroAvaliacao = null) }
        viewModelScope.launch {
            when (val resultado = ocorrencias.avaliarResolucao(ocorrencia, atual.avaliacao)) {
                is ResultadoAvaliacao.Sucesso -> _ui.update {
                    it.copy(ocorrencia = resultado.ocorrencia, enviandoAvaliacao = false, avaliacaoEnviada = true)
                }
                is ResultadoAvaliacao.Recusada -> _ui.update { it.copy(enviandoAvaliacao = false, erroAvaliacao = resultado.mensagem) }
            }
        }
    }

    fun agradecimentoExibido() = _ui.update { it.copy(avaliacaoEnviada = false) }

    companion object {
        fun fabrica(idOcorrencia: String?, protocolo: String?, ocorrencias: OcorrenciaControle) =
            viewModelFactory { initializer { DetalheControle(idOcorrencia, ocorrencias, protocolo) } }
    }
}
