package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.SessaoAutenticada
import br.com.sosmanaus.app.controle.portas.TipoFalhaApi
import br.com.sosmanaus.app.entidade.Perfil
import br.com.sosmanaus.app.entidade.Usuario
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

/** Testes do controle da tela de cadastro (ViewModel) com portas falsas. */
@OptIn(ExperimentalCoroutinesApi::class)
class CadastroControleTest {

    private val gateway = CidadaoGatewayFalso()
    private val autenticacao = GatewayFalso()
    private val controle = CadastroControle(CidadaoControle(gateway, SessaoControle(autenticacao, ArmazenamentoFalso())))

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun preencher() {
        controle.aoAlterarNome("Maria Silva")
        controle.aoAlterarEmail("maria@email.com")
        controle.aoAlterarSenha("sos12345")
        controle.aoAlterarConfirmacao("sos12345")
    }

    @Test
    fun `erros da entidade aparecem nos campos`() {
        controle.cadastrar()
        assertEquals("Informe seu nome.", controle.ui.value.erros.nome)
        assertFalse(controle.ui.value.carregando)
    }

    @Test
    fun `digitar apaga o erro do campo`() {
        controle.cadastrar()
        controle.aoAlterarNome("M")
        assertNull(controle.ui.value.erros.nome)
    }

    @Test
    fun `telefone aceita so digitos e mascara`() {
        controle.aoAlterarTelefone("(92) 9abc9123-4567")
        assertEquals("(92) 99123-4567", controle.ui.value.telefone)
    }

    @Test
    fun `email repetido aparece no campo de email`() {
        gateway.resposta = Result.failure(FalhaApi(TipoFalhaApi.CONFLITO, "x", codigo = "EMAIL_JA_CADASTRADO"))
        preencher()

        controle.cadastrar()

        assertEquals("Este e-mail já está cadastrado.", controle.ui.value.erros.email)
    }

    @Test
    fun `sucesso termina sem erro`() {
        val maria = Usuario("c1", "Maria Silva", "maria@email.com", Perfil.CIDADAO)
        gateway.resposta = Result.success(maria)
        autenticacao.respostaLogin = Result.success(SessaoAutenticada("tk", maria))
        preencher()

        controle.cadastrar()

        assertFalse(controle.ui.value.carregando)
        assertNull(controle.ui.value.erroGeral)
    }
}
