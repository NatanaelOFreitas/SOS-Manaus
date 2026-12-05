package br.com.sosmanaus.app

import android.app.Application
import android.content.Context
import br.com.sosmanaus.app.controle.CidadaoControle
import br.com.sosmanaus.app.controle.MapaControle
import br.com.sosmanaus.app.controle.OcorrenciaControle
import br.com.sosmanaus.app.controle.SessaoControle
import br.com.sosmanaus.app.fronteira.api.AutenticacaoApiGateway
import br.com.sosmanaus.app.fronteira.api.CidadaoApiGateway
import br.com.sosmanaus.app.fronteira.aparelho.LocalizacaoAndroid
import br.com.sosmanaus.app.fronteira.aparelho.ProcessadorFotoAndroid
import br.com.sosmanaus.app.fronteira.api.ClienteHttp
import br.com.sosmanaus.app.fronteira.api.MapaApiGateway
import br.com.sosmanaus.app.fronteira.api.OcorrenciaApiGateway
import br.com.sosmanaus.app.fronteira.api.SosManausApi
import br.com.sosmanaus.app.fronteira.armazenamento.ArmazenamentoSessaoDataStore
import br.com.sosmanaus.app.fronteira.mapa.configurarMapa
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class SosManausApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        configurarMapa(this) // OpenStreetMap (osmdroid)
        container = AppContainer(this)
    }
}

/**
 * Raiz de composição (injeção de dependências manual).
 *
 * É o único lugar que conhece as três camadas ao mesmo tempo: cria as
 * implementações da fronteira (API, DataStore) e as entrega aos controles
 * através das portas.
 *
 *   C-USUÁRIO (sessão) ← AutenticacaoApiGateway + ArmazenamentoSessaoDataStore
 *   C-CIDADÃO          ← CidadaoApiGateway
 *   C-OCORRÊNCIA       ← OcorrenciaApiGateway
 *   C-MAPA             ← MapaApiGateway
 *   telas do SD08      ← LocalizacaoAndroid (GPS) + ProcessadorFotoAndroid (câmera/galeria)
 */
class AppContainer(context: Context) {
    /** Vive enquanto o app estiver aberto; usado para encerrar a sessão quando a API responde 401. */
    private val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    // O cliente HTTP pede o token à sessão a cada chamada (Authorization: Bearer)
    private val api: SosManausApi by lazy {
        ClienteHttp.criarApi(
            urlBase = BuildConfig.API_URL,
            token = { sessaoControle.tokenAtual() },
            aoExpirarSessao = { escopo.launch { sessaoControle.expirar() } },
        )
    }

    val sessaoControle = SessaoControle(
        gateway = AutenticacaoApiGateway(api),
        armazenamento = ArmazenamentoSessaoDataStore(context.applicationContext),
    )

    val cidadaoControle = CidadaoControle(CidadaoApiGateway(api), sessaoControle)

    val ocorrenciaControle = OcorrenciaControle(OcorrenciaApiGateway(api))

    val mapaControle = MapaControle(MapaApiGateway(api))

    /** Portas do aparelho usadas pela tela Registrar (SD08). */
    val localizacao = LocalizacaoAndroid(context.applicationContext)
    val processadorFoto = ProcessadorFotoAndroid(context.applicationContext)
}
