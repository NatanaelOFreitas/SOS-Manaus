package br.com.sosmanaus.app.controle.portas

import br.com.sosmanaus.app.entidade.NovoCidadao
import br.com.sosmanaus.app.entidade.Usuario

/**
 * PORTA do C-CIDADÃO para a API (rotas da fronteira F-CIDADÃO do servidor).
 * Implementada na fronteira por `fronteira/api/CidadaoApiGateway`.
 */
interface CidadaoGateway {
    /**
     * SD04 1: inserirCadastroCidadao(login, senha) → POST /cidadaos.
     * @throws FalhaApi (CONFLITO com codigo EMAIL_JA_CADASTRADO quando o login já existe)
     */
    suspend fun cadastrar(novo: NovoCidadao): Usuario
}
