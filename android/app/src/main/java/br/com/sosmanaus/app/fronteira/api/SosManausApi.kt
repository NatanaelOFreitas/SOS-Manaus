package br.com.sosmanaus.app.fronteira.api

import kotlinx.serialization.Serializable
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST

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
