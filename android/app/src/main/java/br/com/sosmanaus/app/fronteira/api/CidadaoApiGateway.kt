package br.com.sosmanaus.app.fronteira.api

import br.com.sosmanaus.app.controle.portas.CidadaoGateway
import br.com.sosmanaus.app.entidade.NovoCidadao
import br.com.sosmanaus.app.entidade.Usuario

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
}
