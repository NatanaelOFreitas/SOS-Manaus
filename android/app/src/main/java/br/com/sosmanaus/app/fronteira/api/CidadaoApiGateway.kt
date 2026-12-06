package br.com.sosmanaus.app.fronteira.api

import br.com.sosmanaus.app.controle.portas.CidadaoGateway
import br.com.sosmanaus.app.entidade.NovoCidadao
import br.com.sosmanaus.app.entidade.Usuario
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject

/**
 * FRONTEIRA com a API: implementa a porta CidadaoGateway (rotas de F-CIDADÃO no servidor).
 * Converte a entidade em DTO e os erros HTTP em FalhaApi (ver chamarApi).
 */
class CidadaoApiGateway(private val api: SosManausApi) : CidadaoGateway {

    /** SD04 → POST /cidadaos. */
    override suspend fun cadastrar(novo: NovoCidadao): Usuario = chamarApi {
        api.cadastrarCidadao(CadastroCidadaoRequest(novo.nome, novo.email, novo.senha, novo.telefoneOuNulo))
            .usuario.paraEntidade()
    }

    /**
     * SD07 → PATCH /cidadaos/me. O JSON é montado à mão porque `telefone: null`
     * precisa ir explícito (é assim que a API apaga o telefone).
     */
    override suspend fun editarInformacao(nome: String, telefone: String?): Usuario = chamarApi {
        val corpo = buildJsonObject {
            put("nome", JsonPrimitive(nome))
            put("telefone", telefone?.let(::JsonPrimitive) ?: JsonNull)
        }
        api.editarInformacao(corpo).paraEntidade()
    }
}
