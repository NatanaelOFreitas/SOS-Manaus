package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.controle.portas.LocalizacaoGateway
import br.com.sosmanaus.app.controle.portas.ProcessadorFoto
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.ErrosOcorrencia
import br.com.sosmanaus.app.entidade.FotoOcorrencia
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.Ocorrencia
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Aviso do SD08 quando o mesmo problema já está registrado (RN05). */
data class AvisoDuplicada(val protocoloExistente: String?, val mensagem: String)

/** Tudo o que a tela "Registrar problema" precisa desenhar. */
data class RegistrarUiState(
    val foto: FotoOcorrencia? = null,
    val preparandoFoto: Boolean = false,
    val categoria: Categoria? = null,
    val descricao: String = "",
    val local: Local? = null,
    val buscandoLocal: Boolean = false,
    /** O GPS não respondeu ou não há permissão: o cidadão marca o ponto no mapa. */
    val semGps: Boolean = false,
    val erros: ErrosOcorrencia = ErrosOcorrencia(),
    val erroGeral: String? = null,
    val enviando: Boolean = false,
    val duplicada: AvisoDuplicada? = null,
    val acompanhandoDuplicada: Boolean = false,
    /** SD10 feito na duplicada: a tela abre o acompanhamento deste protocolo. */
    val abrirProtocolo: String? = null,
    /** Preenchida quando o registro dá certo: a tela abre "Ocorrência enviada". */
    val registrada: Ocorrencia? = null,
)

/**
 * Estado da tela "Registrar problema" (fronteira F-OCORRÊNCIA, SD08).
 *
 * Junta foto (porta ProcessadorFoto), GPS (porta LocalizacaoGateway), categoria e
 * descrição, e entrega o pedido ao C-OCORRÊNCIA. É um ViewModel só para sobreviver
 * à rotação e à ida até a câmera.
 */
class RegistrarControle(
    private val ocorrencias: OcorrenciaControle,
    private val localizacao: LocalizacaoGateway,
    private val processadorFoto: ProcessadorFoto,
) : ViewModel() {

    private val _ui = MutableStateFlow(RegistrarUiState())
    val ui: StateFlow<RegistrarUiState> = _ui.asStateFlow()

    private var buscaEndereco: Job? = null

    /** Foto tirada pela câmera ou escolhida na galeria (URI do aparelho). */
    fun aoEscolherFoto(endereco: String) {
        _ui.update { it.copy(preparandoFoto = true, erros = it.erros.copy(foto = null)) }
        viewModelScope.launch {
            val foto = processadorFoto.preparar(endereco)
            _ui.update {
                if (foto == null) it.copy(preparandoFoto = false, erros = it.erros.copy(foto = "Não foi possível ler esta imagem."))
                else it.copy(preparandoFoto = false, foto = foto)
            }
        }
    }

    fun removerFoto() = _ui.update { it.copy(foto = null) }

    fun aoEscolherCategoria(categoria: Categoria) =
        _ui.update { it.copy(categoria = categoria, erros = it.erros.copy(categoria = null)) }

    fun aoAlterarDescricao(texto: String) =
        _ui.update { it.copy(descricao = texto.take(NovaOcorrencia.DESCRICAO_MAXIMA), erros = it.erros.copy(descricao = null)) }

    /** RFC_02: "Localização detectada pelo GPS". Chamado depois que a permissão foi concedida. */
    fun usarMinhaLocalizacao() {
        if (_ui.value.buscandoLocal) return
        _ui.update { it.copy(buscandoLocal = true, semGps = false) }
        viewModelScope.launch {
            val atual = localizacao.localAtual()
            if (atual == null) {
                _ui.update { it.copy(buscandoLocal = false, semGps = true) }
            } else {
                _ui.update { it.copy(buscandoLocal = false, local = atual, erros = it.erros.copy(local = null)) }
                completarEndereco(atual)
            }
        }
    }

    /** Permissão de localização negada: o cidadão marca o ponto tocando no mapa. */
    fun semPermissaoDeLocalizacao() = _ui.update { it.copy(semGps = true, buscandoLocal = false) }

    /** "Pequeno mapa permitindo ajustar o ponto": o cidadão tocou no mapa. */
    fun aoAjustarPonto(latitude: Double, longitude: Double) {
        val ponto = Local(latitude, longitude)
        _ui.update { it.copy(local = ponto, erros = it.erros.copy(local = null)) }
        completarEndereco(ponto)
    }

    /** Endereço e bairro aproximados (opcionais na API), sem travar a tela. */
    private fun completarEndereco(ponto: Local) {
        buscaEndereco?.cancel()
        buscaEndereco = viewModelScope.launch {
            val descrito = localizacao.descrever(ponto.latitude, ponto.longitude)
            // Só aplica se o cidadão não moveu o pino enquanto isso
            _ui.update {
                val marcado = it.local
                if (marcado != null && marcado.latitude == ponto.latitude && marcado.longitude == ponto.longitude) it.copy(local = descrito) else it
            }
        }
    }

    /** SD08 1: inserirRegistroOcorrencia(foto, local, categoria, descricao). */
    fun enviar() {
        val atual = _ui.value
        if (atual.enviando || atual.preparandoFoto) return
        _ui.update { it.copy(enviando = true, erroGeral = null) }

        viewModelScope.launch {
            val resultado = ocorrencias.processaRegistroOcorrencia(
                NovaOcorrencia(atual.foto, atual.local, atual.categoria, atual.descricao),
            )
            _ui.update {
                when (resultado) {
                    is ResultadoRegistro.Sucesso -> RegistrarUiState(registrada = resultado.ocorrencia)
                    is ResultadoRegistro.Duplicada ->
                        it.copy(enviando = false, duplicada = AvisoDuplicada(resultado.protocoloExistente, resultado.mensagem))
                    is ResultadoRegistro.Recusado -> it.copy(enviando = false, erros = resultado.erros, erroGeral = resultado.mensagem)
                }
            }
        }
    }

    fun fecharAvisoDuplicada() = _ui.update { it.copy(duplicada = null) }

    /**
     * SD08 → SD10: o problema já estava registrado; em vez de duplicar, o cidadão passa a
     * acompanhar a ocorrência existente (solicitarReceberNotificacao(protocolo)).
     */
    fun acompanharDuplicada() {
        val protocolo = _ui.value.duplicada?.protocoloExistente ?: return
        if (_ui.value.acompanhandoDuplicada) return
        _ui.update { it.copy(acompanhandoDuplicada = true) }
        viewModelScope.launch {
            val resultado = ocorrencias.processaReceberNotificacao(protocolo)
            _ui.update {
                if (resultado.isSuccess) it.copy(acompanhandoDuplicada = false, duplicada = null, abrirProtocolo = protocolo)
                else it.copy(acompanhandoDuplicada = false, duplicada = null, erroGeral = resultado.exceptionOrNull()?.message)
            }
        }
    }

    fun protocoloAberto() = _ui.update { it.copy(abrirProtocolo = null) }

    /** A tela já abriu "Ocorrência enviada": o formulário fica limpo para o próximo registro. */
    fun registroExibido() = _ui.update { it.copy(registrada = null) }

    companion object {
        fun fabrica(ocorrencias: OcorrenciaControle, localizacao: LocalizacaoGateway, processadorFoto: ProcessadorFoto) =
            viewModelFactory { initializer { RegistrarControle(ocorrencias, localizacao, processadorFoto) } }
    }
}
