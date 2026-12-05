package br.com.sosmanaus.app.fronteira.api

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

/**
 * FRONTEIRA com o sistema externo: contrato HTTP da API (Retrofit).
 * As rotas e os formatos estão documentados no Swagger da API (http://localhost:3000/docs).
 * O token da sessão é anexado pelo ClienteHttp; só o SD01 (`me`) o passa explicitamente.
 */
interface SosManausApi {
    // ---------------------------------------------------------------- F-USUÁRIO
    /** SD01 – Fazer login. */
    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): LoginResponse

    /** SD01 – Usuário da sessão (restaurar o login ao abrir o app). */
    @GET("auth/me")
    suspend fun me(@Header("Authorization") bearer: String): UsuarioDto

    // ---------------------------------------------------------------- F-CIDADÃO
    /** SD04 – Cadastrar cidadão (público). */
    @POST("cidadaos")
    suspend fun cadastrarCidadao(@Body body: CadastroCidadaoRequest): UsuarioCriadoResponse

    /** SD07 – Editar informações: { nome?, telefone? } (telefone null apaga). */
    @PATCH("cidadaos/me")
    suspend fun editarInformacao(@Body body: JsonObject): UsuarioDto

    /** SD06 – Avaliar resolução (F-CIDADÃO → C-OCORRÊNCIA no servidor). */
    @POST("cidadaos/me/ocorrencias/{id}/avaliacao")
    suspend fun avaliarResolucao(@Path("id") idOcorrencia: String, @Body body: AvaliacaoRequest): OcorrenciaAvaliadaResponse

    // ------------------------------------------------------------- F-OCORRÊNCIA
    /** SD08 – Registrar ocorrência (foto como data URL base64, até 5 MB). */
    @POST("ocorrencias")
    suspend fun registrarOcorrencia(@Body body: NovaOcorrenciaRequest): OcorrenciaRegistradaResponse

    /** SD05 – Visualizar minhas ocorrências. */
    @GET("ocorrencias/minhas")
    suspend fun minhasOcorrencias(): List<OcorrenciaDto>

    /** SD09 – Acompanhar status (status atual + linha do tempo). */
    @GET("ocorrencias/protocolo/{protocolo}")
    suspend fun acompanharStatus(@Path("protocolo") protocolo: String): AcompanhamentoDto

    /** SD10 – Receber notificações de uma ocorrência (201 inscrito agora; 200 já recebia). */
    @POST("ocorrencias/protocolo/{protocolo}/notificacoes")
    suspend fun receberNotificacoes(@Path("protocolo") protocolo: String): InscricaoNotificacaoResponse

    /** SD10 – Caixa de notificações. */
    @GET("notificacoes")
    suspend fun notificacoes(): List<NotificacaoDto>

    /** SD10 – Marcar notificação como lida (204). */
    @PATCH("notificacoes/{id}/lida")
    suspend fun marcarNotificacaoLida(@Path("id") id: String)

    // ------------------------------------------------------------------- F-MAPA
    /** SD11 – Ver mapa das ocorrências da área (raio até 20 km). */
    @GET("mapa")
    suspend fun mapa(
        @Query("latitude") latitude: Double,
        @Query("longitude") longitude: Double,
        @Query("raio") raioMetros: Int,
        @Query("categoria") categoria: String? = null,
    ): MapaDto
}

// DTOs: formato do JSON trafegado. Não são entidades; são convertidos na fronteira.

@Serializable
data class LoginRequest(val email: String, val senha: String, val canal: String)

@Serializable
data class LoginResponse(val accessToken: String, val usuario: UsuarioDto)

@Serializable
data class UsuarioDto(val id: String, val nome: String, val email: String, val perfil: String, val telefone: String? = null)

@Serializable
data class CadastroCidadaoRequest(val nome: String, val email: String, val senha: String, val telefone: String? = null)

@Serializable
data class UsuarioCriadoResponse(val message: String, val usuario: UsuarioDto)

@Serializable
data class LocalDto(val latitude: Double, val longitude: Double, val endereco: String? = null, val bairro: String? = null)

@Serializable
data class AvaliacaoDto(val satisfacao: Boolean, val comentario: String? = null, val criadoEm: String)

/** OcorrenciaCidadao do Swagger: E-OCORRÊNCIA sem a observação interna. */
@Serializable
data class OcorrenciaDto(
    val id: String,
    val protocolo: String,
    val foto: String,
    val local: LocalDto,
    val categoria: String,
    val descricao: String,
    val status: String,
    val criadoEm: String,
    val atualizadoEm: String,
    val avaliacao: AvaliacaoDto? = null,
    val podeSerAvaliada: Boolean = false,
)

@Serializable
data class NovaOcorrenciaRequest(
    val foto: String,
    val latitude: Double,
    val longitude: Double,
    val endereco: String? = null,
    val bairro: String? = null,
    val categoria: String,
    val descricao: String,
)

@Serializable
data class OcorrenciaRegistradaResponse(val message: String, val ocorrencia: OcorrenciaDto)

@Serializable
data class HistoricoStatusDto(val status: String, val data: String)

@Serializable
data class AcompanhamentoDto(val protocolo: String, val status: String, val historico: List<HistoricoStatusDto> = emptyList())

@Serializable
data class AvaliacaoRequest(val satisfacao: Boolean, val comentario: String? = null)

@Serializable
data class OcorrenciaAvaliadaResponse(val message: String, val ocorrencia: OcorrenciaDto)

@Serializable
data class NotificacaoNovaDto(val protocolo: String, val status: String, val mensagem: String)

@Serializable
data class InscricaoNotificacaoResponse(val message: String, val notificacao: NotificacaoNovaDto? = null)

/** E-NOTIFICAÇÃO como a API lista em GET /notificacoes. */
@Serializable
data class NotificacaoDto(
    val id: String,
    val ocorrenciaId: String,
    val protocolo: String,
    val status: String,
    val mensagem: String,
    val lida: Boolean,
    val criadoEm: String,
)

/** Marcador do SD11 (E-OCORRÊNCIA.acessarMapa). */
@Serializable
data class MarcadorDto(
    val id: String,
    val protocolo: String,
    val latitude: Double,
    val longitude: Double,
    val bairro: String? = null,
    val categoria: String,
    val status: String,
    val descricao: String,
    val criadoEm: String,
)

@Serializable
data class MapaDto(val marcadores: List<MarcadorDto> = emptyList())
