package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.controle.portas.LocalizacaoGateway
import br.com.sosmanaus.app.entidade.AreaMapa
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.MarcadorOcorrencia
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlin.math.abs

data class MapaUiState(
    /** Para onde a câmera do mapa vai (muda só ao abrir e no botão "minha localização"). */
    val foco: Local = Local.CENTRO_DE_MANAUS,
    val zoom: Double = 14.0,
    /** Área que o cidadão está vendo: é o `local` do SD11. */
    val area: AreaMapa = AreaMapa.PADRAO,
    val categoria: Categoria? = null,
    val marcadores: List<MarcadorOcorrencia> = emptyList(),
    val carregando: Boolean = false,
    val buscandoGps: Boolean = false,
    val erro: String? = null,
    /** Alfinete tocado: abre o resumo da ocorrência. */
    val selecionado: MarcadorOcorrencia? = null,
    val selecionadoEhMeu: Boolean = false,
    /** SD10: protocolos que o cidadão passou a acompanhar por aqui. */
    val acompanhando: Set<String> = emptySet(),
    val enviandoAcompanhar: Boolean = false,
    val aviso: String? = null,
)

/**
 * Estado da tela "Mapa" (fronteira F-MAPA, UC11 / SD11) e do mapa pequeno do Início.
 * Busca os marcadores pelo C-MAPA sempre que a área visível ou o filtro mudam.
 * Pelo alfinete de outro cidadão, "Também vejo esse problema" usa o SD10 (C-OCORRÊNCIA).
 */
class MapaTelaControle(
    private val mapa: MapaControle,
    private val ocorrencias: OcorrenciaControle,
    private val localizacao: LocalizacaoGateway,
) : ViewModel() {

    private val _ui = MutableStateFlow(MapaUiState())
    val ui: StateFlow<MapaUiState> = _ui.asStateFlow()

    private var busca: Job? = null

    init {
        carregar()
    }

    /** Centraliza no GPS (a tela pede a permissão antes). */
    fun centralizarNoGps() {
        if (_ui.value.buscandoGps) return
        _ui.update { it.copy(buscandoGps = true) }
        viewModelScope.launch {
            val atual = localizacao.localAtual()
            _ui.update {
                if (atual == null) it.copy(buscandoGps = false, aviso = "Não foi possível obter sua localização.")
                else it.copy(buscandoGps = false, foco = atual, zoom = 15.0, area = AreaMapa(atual, 2_000.0))
            }
            if (atual != null) carregar()
        }
    }

    /** O cidadão arrastou ou deu zoom no mapa (a fronteira já espera ele parar). */
    fun aoMoverMapa(area: AreaMapa) {
        val atual = _ui.value.area
        val mudouPouco = abs(atual.centro.latitude - area.centro.latitude) < 0.0005 &&
            abs(atual.centro.longitude - area.centro.longitude) < 0.0005 &&
            abs(atual.raioMetros - area.raioMetros) < atual.raioMetros * 0.1
        if (mudouPouco) return
        _ui.update { it.copy(area = area) }
        carregar()
    }

    /** Filtro por categoria (null = todas). */
    fun aoFiltrar(categoria: Categoria?) {
        _ui.update { it.copy(categoria = categoria, selecionado = null) }
        carregar()
    }

    fun aoSelecionar(idOcorrencia: String) {
        val marcador = _ui.value.marcadores.firstOrNull { it.id == idOcorrencia } ?: return
        _ui.update { it.copy(selecionado = marcador, selecionadoEhMeu = ocorrencias.buscarNaLista(idOcorrencia) != null) }
    }

    fun fecharSelecao() = _ui.update { it.copy(selecionado = null) }

    /** "Também vejo esse problema" (protótipo) = SD10 solicitarReceberNotificacao(protocolo). */
    fun tambemVejo() {
        val marcador = _ui.value.selecionado ?: return
        if (_ui.value.enviandoAcompanhar) return
        _ui.update { it.copy(enviandoAcompanhar = true) }
        viewModelScope.launch {
            val resultado = ocorrencias.processaReceberNotificacao(marcador.protocolo)
            _ui.update { estado ->
                resultado.fold(
                    onSuccess = { novo ->
                        estado.copy(
                            enviandoAcompanhar = false,
                            acompanhando = estado.acompanhando + marcador.protocolo,
                            aviso = if (novo) "Pronto! Você vai receber as atualizações deste problema." else "Você já acompanha este problema.",
                        )
                    },
                    onFailure = { estado.copy(enviandoAcompanhar = false, aviso = it.message ?: "Não foi possível acompanhar.") },
                )
            }
        }
    }

    fun avisoExibido() = _ui.update { it.copy(aviso = null) }

    /** SD11 1.1 processaVisualizarMapa(local). Uma busca nova cancela a anterior. */
    private fun carregar() {
        busca?.cancel()
        _ui.update { it.copy(carregando = true, erro = null) }
        busca = viewModelScope.launch {
            val estado = _ui.value
            val resultado = mapa.processaVisualizarMapa(estado.area, estado.categoria)
            _ui.update {
                it.copy(
                    carregando = false,
                    marcadores = resultado.getOrDefault(it.marcadores),
                    erro = resultado.exceptionOrNull()?.message,
                )
            }
        }
    }

    companion object {
        fun fabrica(mapa: MapaControle, ocorrencias: OcorrenciaControle, localizacao: LocalizacaoGateway) =
            viewModelFactory { initializer { MapaTelaControle(mapa, ocorrencias, localizacao) } }
    }
}
