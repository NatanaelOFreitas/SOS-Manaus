package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.CidadaoGateway
import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.entidade.Credenciais
import br.com.sosmanaus.app.entidade.EdicaoCidadao
import br.com.sosmanaus.app.entidade.ErrosCadastro
import br.com.sosmanaus.app.entidade.NovoCidadao
import br.com.sosmanaus.app.entidade.Usuario

sealed interface ResultadoCadastro {
    /** Conta criada e sessão aberta. */
    data object Sucesso : ResultadoCadastro

    /** Conta criada, mas o login automático falhou (o cidadão entra pela tela de login). */
    data class CriadoSemLogin(val mensagem: String) : ResultadoCadastro

    /** Erros por campo (da entidade ou da API) e/ou uma mensagem geral. */
    data class Recusado(val erros: ErrosCadastro = ErrosCadastro(), val mensagem: String? = null) : ResultadoCadastro
}

sealed interface ResultadoEdicao {
    data class Sucesso(val usuario: Usuario) : ResultadoEdicao
    data object SemAlteracao : ResultadoEdicao
    data class Recusado(val erros: ErrosCadastro = ErrosCadastro(), val mensagem: String? = null) : ResultadoEdicao
}

/**
 * CONTROLE C-CIDADÃO (Diagrama de Classes Geral), lado do app.
 *
 * Caso de uso UC07 Editar informações (SD07 / VCP07): editarInformacao.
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

    /**
     * SD07 – Editar informações.
     * 1       editarInformacao()             Cidadão → F-CIDADÃO (EditarPerfilScreen)
     * 1.1     editarInformacao()             → este controle
     * 1.1.1   editarUsuario()                → E-USUÁRIO (nome)
     * 1.1.1.1 editarInformacao(telefone)     → E-CIDADÃO (telefone; vazio apaga)
     * Depois de salvo, a sessão passa a mostrar os dados novos (Perfil, saudação do Início).
     */
    suspend fun editarInformacao(atual: Usuario, edicao: EdicaoCidadao): ResultadoEdicao {
        val erros = edicao.validar()
        if (!erros.valido) return ResultadoEdicao.Recusado(erros)
        if (!edicao.alteraAlgo(atual)) return ResultadoEdicao.SemAlteracao

        return try {
            val atualizado = gateway.editarInformacao(edicao.nomeNormalizado, edicao.telefoneOuNulo)
            sessao.atualizarUsuario(atualizado)
            ResultadoEdicao.Sucesso(atualizado)
        } catch (falha: FalhaApi) {
            if (falha.codigo == CODIGO_TELEFONE_INVALIDO) ResultadoEdicao.Recusado(ErrosCadastro(telefone = falha.message))
            else ResultadoEdicao.Recusado(mensagem = falha.message ?: "Não foi possível salvar.")
        }
    }

    private companion object {
        const val CODIGO_EMAIL_JA_CADASTRADO = "EMAIL_JA_CADASTRADO"
        const val CODIGO_TELEFONE_INVALIDO = "TELEFONE_INVALIDO"
    }
}
