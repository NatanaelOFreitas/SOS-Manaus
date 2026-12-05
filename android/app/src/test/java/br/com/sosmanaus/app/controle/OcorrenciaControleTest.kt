package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.TipoFalhaApi
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.FotoOcorrencia
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Testes do CONTROLE C-OCORRÊNCIA no app (SD05, SD08, SD09) com a porta falsa. */
class OcorrenciaControleTest {

    private val gateway = OcorrenciaGatewayFalso()
    private val controle = OcorrenciaControle(gateway)
    private val nova = NovaOcorrencia(FotoOcorrencia(byteArrayOf(1)), Local(-3.1316, -60.0233), Categoria.BURACO, "  Buraco grande na rua  ")

    @Test
    fun `SD08 registrarOcorrencia - envia e devolve o protocolo`() = runTest {
        gateway.respostaRegistro = Result.success(ocorrenciaExemplo())

        val resultado = controle.processaRegistroOcorrencia(nova)

        assertEquals("SOS-2026-00001", (resultado as ResultadoRegistro.Sucesso).ocorrencia.protocolo)
        assertEquals("Buraco grande na rua", gateway.registros.single().descricao) // descrição sem espaços nas pontas
    }

    @Test
    fun `SD08 - RN02 incompleto nao chega na API`() = runTest {
        val resultado = controle.processaRegistroOcorrencia(nova.copy(foto = null))

        assertTrue(gateway.registros.isEmpty())
        assertEquals("Adicione uma foto do problema.", (resultado as ResultadoRegistro.Recusado).erros.foto)
    }

    @Test
    fun `SD08 bloqueiaOcorrenciaRepetida - informa o protocolo existente`() = runTest {
        gateway.respostaRegistro = Result.failure(
            FalhaApi(TipoFalhaApi.CONFLITO, "Este problema já foi registrado no protocolo SOS-2026-00007.", "OCORRENCIA_DUPLICADA", "SOS-2026-00007"),
        )

        val resultado = controle.processaRegistroOcorrencia(nova) as ResultadoRegistro.Duplicada

        assertEquals("SOS-2026-00007", resultado.protocoloExistente)
    }

    @Test
    fun `SD08 - descricao recusada pela API vira erro no campo`() = runTest {
        gateway.respostaRegistro = Result.failure(FalhaApi(TipoFalhaApi.DADOS_INVALIDOS, "Descreva com 10 a 1000 caracteres.", "DESCRICAO_INVALIDA"))

        val resultado = controle.processaRegistroOcorrencia(nova) as ResultadoRegistro.Recusado

        assertEquals("Descreva com 10 a 1000 caracteres.", resultado.erros.descricao)
    }

    @Test
    fun `SD05 - carrega a lista e a nova ocorrencia entra no topo`() = runTest {
        gateway.respostaMinhas = Result.success(listOf(ocorrenciaExemplo("o1", 1)))
        controle.processaVisualizarOcorrenciasCidadao()
        gateway.respostaRegistro = Result.success(ocorrenciaExemplo("o2", 2))

        controle.processaRegistroOcorrencia(nova)

        assertEquals(listOf("o2", "o1"), controle.minhas.value!!.map { it.id })
        assertEquals("o1", controle.buscarNaLista("o1")?.id)
    }

    @Test
    fun `SD05 - falha mantem a lista anterior`() = runTest {
        gateway.respostaMinhas = Result.success(listOf(ocorrenciaExemplo()))
        controle.processaVisualizarOcorrenciasCidadao()
        gateway.respostaMinhas = Result.failure(FalhaApi(TipoFalhaApi.SEM_CONEXAO, "Sem conexão."))

        val resultado = controle.processaVisualizarOcorrenciasCidadao()

        assertTrue(resultado.isFailure)
        assertEquals(1, controle.minhas.value!!.size)
    }

    @Test
    fun `outra conta nao ve a lista da anterior`() = runTest {
        controle.iniciarSessao("c1")
        gateway.respostaMinhas = Result.success(listOf(ocorrenciaExemplo()))
        controle.processaVisualizarOcorrenciasCidadao()

        controle.iniciarSessao("c2")

        assertNull(controle.minhas.value)
    }

    @Test
    fun `SD09 acompanharStatus - devolve o historico`() = runTest {
        gateway.respostaAcompanhamento = Result.success(Acompanhamento("SOS-2026-00001", StatusOcorrencia.EA, emptyList()))

        val resultado = controle.acessaAcompanharStatus("SOS-2026-00001")

        assertEquals(StatusOcorrencia.EA, resultado.getOrThrow().status)
    }
}
