package br.com.sosmanaus.app.fronteira.api

import br.com.sosmanaus.app.BuildConfig
import kotlinx.serialization.json.Json
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.util.concurrent.TimeUnit

/** Monta o cliente HTTP (OkHttp + Retrofit) usado pela fronteira de API. */
object ClienteHttp {
    val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
    }

    /**
     * @param token devolve o token da sessão aberta (SD01), anexado como `Authorization: Bearer`.
     * @param aoExpirarSessao chamado quando uma rota autenticada responde 401 (token vencido ou conta removida).
     */
    fun criarApi(
        urlBase: String,
        token: () -> String? = { null },
        aoExpirarSessao: () -> Unit = {},
    ): SosManausApi {
        // BASIC registra só método, URL e status; nunca o corpo, que contém senha e foto
        val log = HttpLoggingInterceptor().apply {
            level = if (BuildConfig.DEBUG) HttpLoggingInterceptor.Level.BASIC
            else HttpLoggingInterceptor.Level.NONE
        }

        val autenticacao = Interceptor { cadeia ->
            val pedido = cadeia.request()
            val atual = token()
            val comToken = if (pedido.header(CABECALHO) == null && atual != null) {
                pedido.newBuilder().header(CABECALHO, "Bearer $atual").build()
            } else {
                pedido
            }
            val resposta = cadeia.proceed(comToken)
            // 401 numa chamada que levava token = sessão perdida (o login devolve 401 sem token: senha errada)
            if (resposta.code == 401 && comToken.header(CABECALHO) != null) aoExpirarSessao()
            resposta
        }

        val cliente = OkHttpClient.Builder()
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(60, TimeUnit.SECONDS) // SD08 envia a foto (até 5 MB)
            .addInterceptor(autenticacao)
            .addInterceptor(log)
            .build()

        return Retrofit.Builder()
            .baseUrl(urlBase)
            .client(cliente)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()
            .create(SosManausApi::class.java)
    }

    private const val CABECALHO = "Authorization"
}
