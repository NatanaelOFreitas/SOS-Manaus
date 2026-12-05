package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.Ocorrencia
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class DetalheUiState(
    val ocorrencia: Ocorrencia? = null,
    /** SD09 ReturnStatus: status atual + transições com data. */
    val acompanhamento: Acompanhamento? = null,
    val carregando: Boolean = true,
    val erro: String? = null,
)

/**
 * Estado da tela "Detalhes da ocorrência" (UC09 / SD09 Acompanhar status).
 * Mostra os dados da ocorrência e a linha do tempo de E-OCORRÊNCIA.acompanharStatus().
 */
class DetalheControle(
    private val idOcorrencia: String,
    private val ocorrencias: OcorrenciaControle,
) : ViewModel() {

    private val _ui = MutableStateFlow(DetalheUiState(ocorrencia = ocorrencias.buscarNaLista(idOcorrencia)))
    val ui: StateFlow<DetalheUiState> = _ui.asStateFlow()

    init {
        atualizar()
    }

    fun atualizar() {
        _ui.update { it.copy(carregando = true, erro = null) }
        viewModelScope.launch {
            // Aberta por um link direto (ex.: depois do registro), a ocorrência pode não estar na lista ainda
            var ocorrencia = ocorrencias.buscarNaLista(idOcorrencia)
            if (ocorrencia == null) {
                ocorrencias.processaVisualizarOcorrenciasCidadao()
                ocorrencia = ocorrencias.buscarNaLista(idOcorrencia)
            }
            if (ocorrencia == null) {
                _ui.update { it.copy(carregando = false, erro = "Ocorrência não encontrada.") }
                return@launch
            }

            // SD09 1.1 acessaAcompanharStatus(protocolo)
            val acompanhamento = ocorrencias.acessaAcompanharStatus(ocorrencia.protocolo)
            _ui.update {
                it.copy(
                    ocorrencia = ocorrencia,
                    acompanhamento = acompanhamento.getOrNull() ?: it.acompanhamento,
                    carregando = false,
                    erro = acompanhamento.exceptionOrNull()?.message,
                )
            }
        }
    }

    companion object {
        fun fabrica(idOcorrencia: String, ocorrencias: OcorrenciaControle) =
            viewModelFactory { initializer { DetalheControle(idOcorrencia, ocorrencias) } }
    }
}
