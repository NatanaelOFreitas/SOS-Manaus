package br.com.sosmanaus.app.fronteira.api

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.TipoFalhaApi
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import retrofit2.HttpException
import java.io.IOException

/**
 * FRONTEIRA: executa uma chamada à API e traduz qualquer erro técnico em [FalhaApi].
 *
 * A API responde os erros como `{ statusCode, codigo?, message, protocoloExistente? }`
 * (ver tratarErroHttp no backend). Aqui o status HTTP vira [TipoFalhaApi] e o
 * `codigo` segue junto, para o controle decidir sem conhecer HTTP.
 */
internal suspend fun <T> chamarApi(bloco: suspend () -> T): T = try {
    bloco()
} catch (e: HttpException) {
    throw traduzir(e)
} catch (e: IOException) {
    throw FalhaApi(TipoFalhaApi.SEM_CONEXAO, "Não foi possível conectar ao servidor. Verifique sua internet.")
} catch (e: SerializationException) {
    throw FalhaApi(TipoFalhaApi.INESPERADA, "Resposta inesperada do servidor.")
} catch (e: IllegalArgumentException) {
    throw FalhaApi(TipoFalhaApi.INESPERADA, "Resposta inesperada do servidor.")
}

private fun traduzir(e: HttpException): FalhaApi {
    val corpo = lerCorpoErro(e)
    val mensagem = corpo?.texto("message")
    val tipo = when (e.code()) {
        400, 413, 415, 422 -> TipoFalhaApi.DADOS_INVALIDOS
        401 -> TipoFalhaApi.SESSAO_EXPIRADA
        403 -> TipoFalhaApi.ACESSO_NEGADO
        404 -> TipoFalhaApi.NAO_ENCONTRADO
        409, 428 -> TipoFalhaApi.CONFLITO
        429 -> TipoFalhaApi.MUITAS_TENTATIVAS
        else -> TipoFalhaApi.INESPERADA
    }
    val padrao = when (tipo) {
        TipoFalhaApi.SESSAO_EXPIRADA -> "Sua sessão expirou. Entre novamente."
        TipoFalhaApi.MUITAS_TENTATIVAS -> "Muitas tentativas. Aguarde um minuto e tente novamente."
        TipoFalhaApi.NAO_ENCONTRADO -> "Não encontrado."
        else -> "Erro inesperado (código ${e.code()})."
    }
    return FalhaApi(
        tipo = tipo,
        mensagem = if (tipo == TipoFalhaApi.MUITAS_TENTATIVAS) padrao else mensagem ?: padrao,
        codigo = corpo?.texto("codigo"),
        protocoloExistente = corpo?.texto("protocoloExistente"),
    )
}

private fun lerCorpoErro(e: HttpException): JsonObject? = runCatching {
    ClienteHttp.json.parseToJsonElement(e.response()?.errorBody()?.string().orEmpty()).jsonObject
}.getOrNull()

/** Lê um campo de texto; `message` pode vir como lista de textos. */
private fun JsonObject.texto(campo: String): String? = runCatching {
    val valor = this[campo]
    if (valor == null || valor is JsonNull) return null
    if (valor is JsonArray) valor.first().jsonPrimitive.content else valor.jsonPrimitive.content
}.getOrNull()
