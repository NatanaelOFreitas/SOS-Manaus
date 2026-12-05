package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.entidade.Ocorrencia
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class SolicitacoesUiState(
    /** null = ainda carregando pela primeira vez. */
    val ocorrencias: List<Ocorrencia>? = null,
    val atualizando: Boolean = false,
    val erro: String? = null,
)

/**
 * Estado das telas "Minhas solicitações" e da lista de recentes do Início (SD05).
 * Os dados vêm do C-OCORRÊNCIA; aqui fica só o carregamento e o erro da tela.
 */
class SolicitacoesControle(private val ocorrencias: OcorrenciaControle) : ViewModel() {

    private val carregamento = MutableStateFlow(SolicitacoesUiState())

    val ui: StateFlow<SolicitacoesUiState> =
        combine(ocorrencias.minhas, carregamento) { lista, estado -> estado.copy(ocorrencias = lista) }
            .stateIn(viewModelScope, SharingStarted.Eagerly, SolicitacoesUiState(ocorrencias = ocorrencias.minhas.value))

    init {
        if (ocorrencias.minhas.value == null) atualizar()
    }

    /** SD05 1: solicitaVisualizarOcorrenciasCidadao() (também no "puxar para atualizar"). */
    fun atualizar() {
        if (carregamento.value.atualizando) return
        carregamento.update { it.copy(atualizando = true, erro = null) }
        viewModelScope.launch {
            val resultado = ocorrencias.processaVisualizarOcorrenciasCidadao()
            carregamento.update { it.copy(atualizando = false, erro = resultado.exceptionOrNull()?.message) }
        }
    }

    companion object {
        fun fabrica(ocorrencias: OcorrenciaControle) = viewModelFactory { initializer { SolicitacoesControle(ocorrencias) } }
    }
}
