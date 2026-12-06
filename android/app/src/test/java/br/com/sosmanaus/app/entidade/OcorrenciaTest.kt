package br.com.sosmanaus.app.entidade

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.ZoneId

/** Testes das ENTIDADES da ocorrência no app: RN02 no registro e a linha do tempo do SD09. */
class OcorrenciaTest {

    private val foto = FotoOcorrencia(byteArrayOf(1, 2, 3))
    private val local = Local(-3.1316, -60.0233)
    private val completa = NovaOcorrencia(foto, local, Categoria.BURACO, "Buraco grande na rua")

    @Test
    fun `RN02 - registro completo e valido`() {
        assertTrue(completa.validar().valido)
    }

    @Test
    fun `RN02 - foto, local, categoria e descricao sao obrigatorios`() {
        val erros = NovaOcorrencia().validar()
        assertEquals("Adicione uma foto do problema.", erros.foto)
        assertEquals("Informe o local do problema.", erros.local)
        assertEquals("Escolha uma categoria.", erros.categoria)
        assertEquals("Descreva o problema com pelo menos 10 caracteres.", erros.descricao)
        assertFalse(erros.valido)
    }

    @Test
    fun `descricao curta ou longa demais`() {
        assertEquals("Descreva o problema com pelo menos 10 caracteres.", completa.copy(descricao = "  buraco  ").validar().descricao)
        assertEquals("Use no máximo 1000 caracteres.", completa.copy(descricao = "x".repeat(1001)).validar().descricao)
    }

    @Test
    fun `foto acima de 5 MB e recusada`() {
        val grande = FotoOcorrencia(ByteArray(FotoOcorrencia.TAMANHO_MAXIMO_BYTES + 1))
        assertEquals("A foto precisa ter até 5 MB.", completa.copy(foto = grande).validar().foto)
    }

    @Test
    fun `coordenadas zeradas nao valem como local`() {
        assertFalse(Local(0.0, 0.0).valido)
        assertEquals("Informe o local do problema.", completa.copy(local = Local(0.0, 0.0)).validar().local)
    }

    @Test
    fun `descricao do local usa endereco e bairro, ou as coordenadas`() {
        assertEquals("Av. Eduardo Ribeiro, Centro", Local(-3.1, -60.0, "Av. Eduardo Ribeiro", "Centro").descricao)
        assertEquals("-3.13160, -60.02330", local.descricao)
    }

    @Test
    fun `codigos desconhecidos da API nao derrubam o app`() {
        assertEquals(Categoria.OUTROS, Categoria.deCodigo("NOVA_CATEGORIA"))
        assertEquals(Categoria.AGUA_ESGOTO, Categoria.deCodigo("AGUA_ESGOTO"))
    }

    private fun em(dia: Int) = Instant.parse("2026-12-%02dT12:00:00Z".format(dia))

    @Test
    fun `SD09 - linha do tempo marca as etapas concluidas e a atual`() {
        val acompanhamento = Acompanhamento(
            "SOS-2026-00001",
            StatusOcorrencia.EA,
            listOf(RegistroStatus(StatusOcorrencia.RC, em(1)), RegistroStatus(StatusOcorrencia.EA, em(2))),
        )
        val linha = acompanhamento.linhaDoTempo()

        assertEquals(listOf(StatusOcorrencia.RC, StatusOcorrencia.EA, StatusOcorrencia.ED, StatusOcorrencia.RS), linha.map { it.status })
        assertEquals(listOf(true, true, false, false), linha.map { it.concluida })
        assertTrue(linha[1].atual)
        assertNull(linha[2].data)
    }

    @Test
    fun `SD09 - ocorrencia recusada termina em Recusado`() {
        val acompanhamento = Acompanhamento(
            "SOS-2026-00001",
            StatusOcorrencia.RU,
            listOf(
                RegistroStatus(StatusOcorrencia.RC, em(1)),
                RegistroStatus(StatusOcorrencia.EA, em(2)),
                RegistroStatus(StatusOcorrencia.RU, em(3)),
            ),
        )
        assertEquals(listOf(StatusOcorrencia.RC, StatusOcorrencia.EA, StatusOcorrencia.RU), acompanhamento.linhaDoTempo().map { it.status })
        assertTrue(acompanhamento.linhaDoTempo().last().atual)
    }

    @Test
    fun `datas no formato brasileiro`() {
        assertEquals("05/12/2026", Ocorrencia.formatarData(Instant.parse("2026-12-05T15:00:00Z"), ZoneId.of("America/Manaus")))
        assertEquals("05/12/2026 às 11:00", Ocorrencia.formatarDataHora(Instant.parse("2026-12-05T15:00:00Z"), ZoneId.of("America/Manaus")))
    }

    @Test
    fun `status finais do Diagrama de Estados`() {
        assertTrue(StatusOcorrencia.RS.final)
        assertTrue(StatusOcorrencia.RU.final)
        assertFalse(StatusOcorrencia.ED.final)
    }
}
