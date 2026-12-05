package br.com.sosmanaus.app.entidade

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant

/** Testes das ENTIDADES da fase 3: E-AVALIAÇÃO (SD06), edição do cidadão (SD07), E-NOTIFICAÇÃO (SD10) e área do mapa (SD11). */
class Fase3EntidadeTest {

    private fun ocorrencia(status: StatusOcorrencia, podeSerAvaliada: Boolean = status == StatusOcorrencia.RS, avaliacao: Avaliacao? = null) =
        Ocorrencia(
            id = "o1",
            protocolo = "SOS-2026-00001",
            foto = "/fotos/o1.jpg",
            local = Local(-3.13, -60.02),
            categoria = Categoria.BURACO,
            descricao = "Buraco grande na rua",
            status = status,
            criadoEm = Instant.parse("2026-12-01T12:00:00Z"),
            atualizadoEm = Instant.parse("2026-12-01T12:00:00Z"),
            avaliacao = avaliacao,
            podeSerAvaliada = podeSerAvaliada,
        )

    @Test
    fun `SD06 - avaliacao valida numa ocorrencia Resolvida`() {
        assertNull(NovaAvaliacao(true, "Ficou ótimo").validar(ocorrencia(StatusOcorrencia.RS)))
    }

    @Test
    fun `SD06 RN04 - so depois de resolvida e uma unica vez`() {
        assertEquals(
            "Só é possível avaliar depois que o problema for resolvido.",
            NovaAvaliacao(true).validar(ocorrencia(StatusOcorrencia.ED)),
        )
        val jaAvaliada = ocorrencia(StatusOcorrencia.RS, podeSerAvaliada = false, avaliacao = Avaliacao(true, null, Instant.now()))
        assertEquals("Esta ocorrência já foi avaliada.", NovaAvaliacao(false).validar(jaAvaliada))
    }

    @Test
    fun `SD06 - precisa responder sim ou nao e o comentario tem limite`() {
        val resolvida = ocorrencia(StatusOcorrencia.RS)
        assertEquals("Responda se o problema foi realmente resolvido.", NovaAvaliacao().validar(resolvida))
        assertEquals("O comentário pode ter no máximo 500 caracteres.", NovaAvaliacao(true, "x".repeat(501)).validar(resolvida))
        assertNull(NovaAvaliacao(false, "   ").comentarioOuNulo)
    }

    private val maria = Usuario("c1", "Maria Silva", "maria@email.com", Perfil.CIDADAO, "92991234567")

    @Test
    fun `SD07 - edicao comeca com os dados atuais e detecta se mudou algo`() {
        val edicao = EdicaoCidadao.de(maria)
        assertEquals("(92) 99123-4567", edicao.telefone)
        assertFalse(edicao.alteraAlgo(maria))
        assertTrue(edicao.copy(nome = "Maria S. Silva").alteraAlgo(maria))
    }

    @Test
    fun `SD07 - telefone vazio apaga e telefone sem DDD e recusado`() {
        assertNull(EdicaoCidadao("Maria Silva", "").telefoneOuNulo)
        assertTrue(EdicaoCidadao("Maria Silva", "").alteraAlgo(maria))
        assertEquals("Informe o telefone com DDD.", EdicaoCidadao("Maria Silva", "99123").validar().telefone)
        assertEquals("Informe seu nome.", EdicaoCidadao("  ", "").validar().nome)
    }

    @Test
    fun `SD10 - quando a notificacao chegou`() {
        val agora = Instant.parse("2026-12-05T12:00:00Z")
        fun noti(antes: Long) = Notificacao("n", "o", "SOS-2026-00001", StatusOcorrencia.EA, "m", false, agora.minusSeconds(antes))
        assertEquals("agora", noti(10).quando(agora))
        assertEquals("há 5 min", noti(300).quando(agora))
        assertEquals("há 3 h", noti(3 * 3600).quando(agora))
        assertEquals("há 1 dia", noti(26 * 3600).quando(agora))
    }

    @Test
    fun `SD11 - a area do mapa respeita o raio maximo da API`() {
        assertEquals(20_000.0, AreaMapa(Local.CENTRO_DE_MANAUS, 90_000.0).limitada().raioMetros, 0.0)
        assertEquals(200.0, AreaMapa(Local.CENTRO_DE_MANAUS, 10.0).limitada().raioMetros, 0.0)
    }
}
