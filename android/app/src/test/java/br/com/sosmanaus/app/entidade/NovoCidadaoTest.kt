package br.com.sosmanaus.app.entidade

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Testes da ENTIDADE E-CIDADÃO no cadastro (UC04 / SD04): regras puras, sem Android. */
class NovoCidadaoTest {

    private val valido = NovoCidadao("Maria Silva", "maria@email.com", "sos12345", "sos12345", "(92) 99123-4567")

    @Test
    fun `cadastro completo e valido`() {
        assertTrue(valido.validar().valido)
    }

    @Test
    fun `telefone e opcional`() {
        assertTrue(valido.copy(telefone = "").validar().valido)
        assertNull(valido.copy(telefone = "  ").telefoneOuNulo)
    }

    @Test
    fun `campos obrigatorios vazios geram erro em cada um`() {
        val erros = NovoCidadao("", "", "", "").validar()
        assertEquals("Informe seu nome.", erros.nome)
        assertEquals("Informe seu e-mail.", erros.email)
        assertEquals("Informe sua senha.", erros.senha)
        assertEquals("Confirme sua senha.", erros.confirmacaoSenha)
        assertFalse(erros.valido)
    }

    @Test
    fun `senhas diferentes nao conferem`() {
        assertEquals("As senhas não conferem.", valido.copy(confirmacaoSenha = "outra123").validar().confirmacaoSenha)
    }

    @Test
    fun `senha curta segue a mesma regra do login`() {
        assertEquals("A senha deve ter pelo menos 6 caracteres.", valido.copy(senha = "123", confirmacaoSenha = "123").validar().senha)
    }

    @Test
    fun `telefone precisa de DDD, como em E-CIDADAO da API (10 a 13 digitos)`() {
        assertEquals("Informe o telefone com DDD.", valido.copy(telefone = "99123-4567").validar().telefone)
        assertNull(valido.copy(telefone = "9233214567").validar().telefone)
    }

    @Test
    fun `normaliza antes de enviar`() {
        val novo = NovoCidadao("  Maria   Silva ", " Maria@Email.COM ", "sos12345", "sos12345", "(92) 99123-4567").normalizado()
        assertEquals("Maria Silva", novo.nome)
        assertEquals("maria@email.com", novo.email)
        assertEquals("92991234567", novo.telefoneOuNulo)
    }

    @Test
    fun `formata telefone para exibir`() {
        assertEquals("(92) 99123-4567", NovoCidadao.formatarTelefone("92991234567"))
        assertEquals("(92) 3321-4567", NovoCidadao.formatarTelefone("9233214567"))
    }

    @Test
    fun `iniciais do usuario para o avatar`() {
        assertEquals("MS", Usuario("1", "maria da silva", "m@x.com", Perfil.CIDADAO).iniciais)
        assertEquals("J", Usuario("1", "João", "j@x.com", Perfil.CIDADAO).iniciais)
    }
}
