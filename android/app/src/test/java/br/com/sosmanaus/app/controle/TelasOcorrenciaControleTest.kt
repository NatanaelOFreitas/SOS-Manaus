package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.TipoFalhaApi
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** Testes dos controles das telas Registrar, Solicitações e Detalhes (ViewModels) com portas falsas. */
@OptIn(ExperimentalCoroutinesApi::class)
class TelasOcorrenciaControleTest {

    private val gateway = OcorrenciaGatewayFalso()
    private val ocorrencias = OcorrenciaControle(gateway)
    private val gps = LocalizacaoFalsa()

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    private fun registrar() = RegistrarControle(ocorrencias, gps, ProcessadorFotoFalso())

    @Test
    fun `Registrar - GPS preenche o local e completa endereco e bairro`() {
        gps.atual = Local(-3.1316, -60.0233)
        val controle = registrar()

        controle.usarMinhaLocalizacao()

        assertEquals("Centro", controle.ui.value.local?.bairro)
        assertFalse(controle.ui.value.buscandoLocal)
    }

    @Test
    fun `Registrar - sem GPS pede para marcar no mapa e o toque define o ponto`() {
        val controle = registrar()

        controle.usarMinhaLocalizacao()
        assertTrue(controle.ui.value.semGps)

        controle.aoAjustarPonto(-3.09, -60.01)
        assertEquals(-3.09, controle.ui.value.local!!.latitude, 0.0)
    }

    @Test
    fun `Registrar - imagem ilegivel vira erro da foto`() {
        val controle = registrar()
        controle.aoEscolherFoto("ruim")
        assertEquals("Não foi possível ler esta imagem.", controle.ui.value.erros.foto)
        assertNull(controle.ui.value.foto)
    }

    @Test
    fun `Registrar - enviar incompleto mostra os erros da RN02`() {
        val controle = registrar()
        controle.enviar()
        assertNotNull(controle.ui.value.erros.foto)
        assertNotNull(controle.ui.value.erros.categoria)
        assertFalse(controle.ui.value.enviando)
    }

    @Test
    fun `Registrar - sucesso limpa o formulario e entrega a ocorrencia registrada`() {
        gateway.respostaRegistro = Result.success(ocorrenciaExemplo())
        gps.atual = Local(-3.1316, -60.0233)
        val controle = registrar()
        controle.aoEscolherFoto("content://foto")
        controle.aoEscolherCategoria(Categoria.BURACO)
        controle.aoAlterarDescricao("Buraco grande na rua")
        controle.usarMinhaLocalizacao()

        controle.enviar()

        assertEquals("SOS-2026-00001", controle.ui.value.registrada?.protocolo)
        assertNull(controle.ui.value.foto)
        assertEquals("Centro", gateway.registros.single().local?.bairro)
    }

    @Test
    fun `Registrar - duplicada mostra o aviso com o protocolo existente`() {
        gateway.respostaRegistro = Result.failure(FalhaApi(TipoFalhaApi.CONFLITO, "Já registrado.", "OCORRENCIA_DUPLICADA", "SOS-2026-00007"))
        gps.atual = Local(-3.1316, -60.0233)
        val controle = registrar()
        controle.aoEscolherFoto("content://foto")
        controle.aoEscolherCategoria(Categoria.BURACO)
        controle.aoAlterarDescricao("Buraco grande na rua")
        controle.usarMinhaLocalizacao()

        controle.enviar()

        assertEquals("SOS-2026-00007", controle.ui.value.duplicada?.protocoloExistente)
        controle.fecharAvisoDuplicada()
        assertNull(controle.ui.value.duplicada)
    }

    @Test
    fun `Solicitacoes - carrega ao abrir e mostra erro sem perder a lista`() {
        gateway.respostaMinhas = Result.success(listOf(ocorrenciaExemplo()))
        val controle = SolicitacoesControle(ocorrencias)
        assertEquals(1, controle.ui.value.ocorrencias!!.size)

        gateway.respostaMinhas = Result.failure(FalhaApi(TipoFalhaApi.SEM_CONEXAO, "Sem conexão."))
        controle.atualizar()

        assertEquals("Sem conexão.", controle.ui.value.erro)
        assertEquals(1, controle.ui.value.ocorrencias!!.size)
    }

    @Test
    fun `Detalhes - abre pela lista e busca a linha do tempo`() {
        gateway.respostaMinhas = Result.success(listOf(ocorrenciaExemplo(status = StatusOcorrencia.EA)))
        gateway.respostaAcompanhamento = Result.success(Acompanhamento("SOS-2026-00001", StatusOcorrencia.EA, emptyList()))

        val controle = DetalheControle("o1", ocorrencias)

        assertEquals("SOS-2026-00001", controle.ui.value.ocorrencia?.protocolo)
        assertEquals(StatusOcorrencia.EA, controle.ui.value.acompanhamento?.status)
        assertFalse(controle.ui.value.carregando)
    }

    @Test
    fun `Detalhes - ocorrencia inexistente`() {
        val controle = DetalheControle("nao-existe", ocorrencias)
        assertEquals("Ocorrência não encontrada.", controle.ui.value.erro)
    }
}
