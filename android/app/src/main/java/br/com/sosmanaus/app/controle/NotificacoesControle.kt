package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.entidade.Notificacao
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class NotificacoesUiState(
    val notificacoes: List<Notificacao>? = null,
    val atualizando: Boolean = false,
    val erro: String? = null,
) {
    val naoLidas: Int get() = notificacoes?.count { !it.lida } ?: 0
}

/**
 * Estado da tela "Notificações" (UC10 / SD10, lado do recebimento).
 * As notificações ficam no C-OCORRÊNCIA; aqui ficam o carregamento e o erro da tela.
 */
class NotificacoesControle(private val ocorrencias: OcorrenciaControle) : ViewModel() {

    private val carregamento = MutableStateFlow(NotificacoesUiState())

    val ui: StateFlow<NotificacoesUiState> =
        combine(ocorrencias.notificacoes, carregamento) { lista, estado -> estado.copy(notificacoes = lista) }
            .stateIn(viewModelScope, SharingStarted.Eagerly, NotificacoesUiState(notificacoes = ocorrencias.notificacoes.value))

    init {
        atualizar()
    }

    fun atualizar() {
        if (carregamento.value.atualizando) return
        carregamento.update { it.copy(atualizando = true, erro = null) }
        viewModelScope.launch {
            val resultado = ocorrencias.atualizarNotificacoes()
            carregamento.update { it.copy(atualizando = false, erro = resultado.exceptionOrNull()?.message) }
        }
    }

    /** O cidadão tocou na notificação: fica lida (a tela abre a ocorrência). */
    fun abrir(notificacao: Notificacao) {
        viewModelScope.launch { ocorrencias.marcarNotificacaoLida(notificacao.id) }
    }

    companion object {
        fun fabrica(ocorrencias: OcorrenciaControle) = viewModelFactory { initializer { NotificacoesControle(ocorrencias) } }
    }
}
