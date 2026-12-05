package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.CidadaoGateway
import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.entidade.Credenciais
import br.com.sosmanaus.app.entidade.ErrosCadastro
import br.com.sosmanaus.app.entidade.NovoCidadao

sealed interface ResultadoCadastro {
    /** Conta criada e sessão aberta. */
    data object Sucesso : ResultadoCadastro

    /** Conta criada, mas o login automático falhou (o cidadão entra pela tela de login). */
    data class CriadoSemLogin(val mensagem: String) : ResultadoCadastro

    /** Erros por campo (da entidade ou da API) e/ou uma mensagem geral. */
    data class Recusado(val erros: ErrosCadastro = ErrosCadastro(), val mensagem: String? = null) : ResultadoCadastro
}

/**
 * CONTROLE C-CIDADÃO (Diagrama de Classes Geral), lado do app.
 *
 * Caso de uso UC04 Cadastrar cidadão (SD04 / VCP04):
 *   1       inserirCadastroCidadao(login, senha)    Cidadão → F-CIDADÃO (CadastroScreen)
 *   1.1     processarCadastroCidadao()              → este controle
 *           E-CIDADÃO (NovoCidadao) confere o formato; a API faz o resto:
 *   1.1.1.1.1   bloqueiaContaRepetida()              → 409 EMAIL_JA_CADASTRADO
 *   1.1.1.1.2.1 registrarContaCidadao()              → 201 mensagemCadastroCidadaoRealizado()
 * Depois do cadastro, abre a sessão (SD01) com o mesmo login e senha.
 *
 * Não conhece Compose nem HTTP: fala com a API pela porta CidadaoGateway.
 */
class CidadaoControle(
    private val gateway: CidadaoGateway,
    private val sessao: SessaoControle,
) {

    suspend fun processarCadastroCidadao(dados: NovoCidadao): ResultadoCadastro {
        val erros = dados.validar() // regra da entidade E-CIDADÃO
        if (!erros.valido) return ResultadoCadastro.Recusado(erros)

        val novo = dados.normalizado()
        try {
            gateway.cadastrar(novo)
        } catch (falha: FalhaApi) {
            return when (falha.codigo) {
                // 1.1.1.1.1 bloqueiaContaRepetida()
                CODIGO_EMAIL_JA_CADASTRADO -> ResultadoCadastro.Recusado(ErrosCadastro(email = "Este e-mail já está cadastrado."))
                CODIGO_TELEFONE_INVALIDO -> ResultadoCadastro.Recusado(ErrosCadastro(telefone = falha.message))
                else -> ResultadoCadastro.Recusado(mensagem = falha.message ?: "Não foi possível criar a conta.")
            }
        }

        // Cadastro realizado: entra direto com a conta nova (SD01)
        return when (val login = sessao.entrar(Credenciais(novo.email, novo.senha))) {
            ResultadoLogin.Sucesso -> ResultadoCadastro.Sucesso
            is ResultadoLogin.Falha -> ResultadoCadastro.CriadoSemLogin("Conta criada! ${login.mensagem}")
        }
    }

    private companion object {
        const val CODIGO_EMAIL_JA_CADASTRADO = "EMAIL_JA_CADASTRADO"
        const val CODIGO_TELEFONE_INVALIDO = "TELEFONE_INVALIDO"
    }
}
