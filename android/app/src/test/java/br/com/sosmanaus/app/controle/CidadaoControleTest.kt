package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.FalhaAutenticacao
import br.com.sosmanaus.app.controle.portas.SessaoAutenticada
import br.com.sosmanaus.app.controle.portas.TipoFalha
import br.com.sosmanaus.app.controle.portas.TipoFalhaApi
import br.com.sosmanaus.app.entidade.EstadoSessao
import br.com.sosmanaus.app.entidade.NovoCidadao
import br.com.sosmanaus.app.entidade.Perfil
import br.com.sosmanaus.app.entidade.Usuario
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Testes do CONTROLE C-CIDADÃO (SD04 – Cadastrar cidadão) com portas falsas. */
class CidadaoControleTest {

    private val maria = Usuario("c1", "Maria Silva", "maria@email.com", Perfil.CIDADAO, "92991234567")
    private val autenticacao = GatewayFalso()
    private val sessao = SessaoControle(autenticacao, ArmazenamentoFalso())
    private val gateway = CidadaoGatewayFalso()
    private val controle = CidadaoControle(gateway, sessao)

    private val dados = NovoCidadao(" Maria Silva ", "Maria@Email.com", "sos12345", "sos12345", "(92) 99123-4567")

    @Test
    fun `cadastro valido envia os dados normalizados e ja entra no app`() = runTest {
        gateway.resposta = Result.success(maria)
        autenticacao.respostaLogin = Result.success(SessaoAutenticada("tk", maria))

        val resultado = controle.processarCadastroCidadao(dados)

        assertEquals(ResultadoCadastro.Sucesso, resultado)
        val enviado = gateway.cadastros.single()
        assertEquals("maria@email.com", enviado.email)
        assertEquals("92991234567", enviado.telefoneOuNulo)
        assertEquals("maria@email.com", autenticacao.credenciaisRecebidas.single().email) // SD01 com a conta nova
        assertTrue(sessao.estado.value is EstadoSessao.Logado)
    }

    @Test
    fun `dados invalidos nao chegam na API`() = runTest {
        val resultado = controle.processarCadastroCidadao(dados.copy(confirmacaoSenha = "diferente"))

        assertTrue(gateway.cadastros.isEmpty())
        assertEquals("As senhas não conferem.", (resultado as ResultadoCadastro.Recusado).erros.confirmacaoSenha)
    }

    @Test
    fun `SD04 bloqueiaContaRepetida - email ja cadastrado vira erro no campo`() = runTest {
        gateway.resposta = Result.failure(FalhaApi(TipoFalhaApi.CONFLITO, "Login já cadastrado.", codigo = "EMAIL_JA_CADASTRADO"))

        val resultado = controle.processarCadastroCidadao(dados) as ResultadoCadastro.Recusado

        assertEquals("Este e-mail já está cadastrado.", resultado.erros.email)
    }

    @Test
    fun `sem internet vira mensagem geral`() = runTest {
        gateway.resposta = Result.failure(FalhaApi(TipoFalhaApi.SEM_CONEXAO, "Não foi possível conectar ao servidor."))

        val resultado = controle.processarCadastroCidadao(dados) as ResultadoCadastro.Recusado

        assertEquals("Não foi possível conectar ao servidor.", resultado.mensagem)
    }

    @Test
    fun `conta criada mas login automatico falhou`() = runTest {
        gateway.resposta = Result.success(maria)
        autenticacao.respostaLogin = Result.failure(FalhaAutenticacao(TipoFalha.SEM_CONEXAO, "Sem conexão."))

        val resultado = controle.processarCadastroCidadao(dados)

        assertTrue(resultado is ResultadoCadastro.CriadoSemLogin)
        assertTrue(sessao.estado.value !is EstadoSessao.Logado)
    }
}
