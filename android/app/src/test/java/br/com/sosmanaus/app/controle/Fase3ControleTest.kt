package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.SessaoAutenticada
import br.com.sosmanaus.app.controle.portas.TipoFalhaApi
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.AreaMapa
import br.com.sosmanaus.app.entidade.Avaliacao
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.EdicaoCidadao
import br.com.sosmanaus.app.entidade.EstadoSessao
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.NovaAvaliacao
import br.com.sosmanaus.app.entidade.Perfil
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import br.com.sosmanaus.app.entidade.Usuario
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.time.Instant

/** Testes dos controles da fase 3: SD06, SD07, SD10 e SD11, com portas falsas. */
@OptIn(ExperimentalCoroutinesApi::class)
class Fase3ControleTest {

    private val gateway = OcorrenciaGatewayFalso()
    private val ocorrencias = OcorrenciaControle(gateway)
    private val mapaGateway = MapaGatewayFalso()
    private val gps = LocalizacaoFalsa()

    @Before
    fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())

    @After
    fun tearDown() = Dispatchers.resetMain()

    // ------------------------------------------------------------------ SD06

    @Test
    fun `SD06 - avaliar envia a resposta e atualiza a ocorrencia na lista`() = runTest {
        val resolvida = ocorrenciaExemplo(status = StatusOcorrencia.RS).copy(podeSerAvaliada = true)
        gateway.respostaMinhas = Result.success(listOf(resolvida))
        ocorrencias.processaVisualizarOcorrenciasCidadao()
        val avaliada = resolvida.copy(podeSerAvaliada = false, avaliacao = Avaliacao(true, "Ótimo", Instant.now()))
        gateway.respostaAvaliacao = Result.success(avaliada)

        val resultado = ocorrencias.avaliarResolucao(resolvida, NovaAvaliacao(true, "  Ótimo  "))

        assertTrue(resultado is ResultadoAvaliacao.Sucesso)
        assertEquals("Ótimo", gateway.avaliacoes.single().second.comentario)
        assertEquals(true, ocorrencias.buscarNaLista("o1")?.avaliacao?.satisfacao)
    }

    @Test
    fun `SD06 RN04 - ocorrencia nao resolvida nao chega na API`() = runTest {
        val resultado = ocorrencias.avaliarResolucao(ocorrenciaExemplo(status = StatusOcorrencia.ED), NovaAvaliacao(true))
        assertTrue(resultado is ResultadoAvaliacao.Recusada)
        assertTrue(gateway.avaliacoes.isEmpty())
    }

    @Test
    fun `SD06 - tela de detalhes envia a avaliacao`() {
        val resolvida = ocorrenciaExemplo(status = StatusOcorrencia.RS).copy(podeSerAvaliada = true)
        gateway.respostaMinhas = Result.success(listOf(resolvida))
        gateway.respostaAcompanhamento = Result.success(Acompanhamento("SOS-2026-00001", StatusOcorrencia.RS, emptyList()))
        gateway.respostaAvaliacao = Result.success(resolvida.copy(podeSerAvaliada = false, avaliacao = Avaliacao(false, null, Instant.now())))
        val controle = DetalheControle("o1", ocorrencias)

        controle.enviarAvaliacao()
        assertEquals("Responda se o problema foi realmente resolvido.", controle.ui.value.erroAvaliacao)

        controle.aoResponderResolvido(false)
        controle.enviarAvaliacao()
        assertTrue(controle.ui.value.avaliacaoEnviada)
        assertFalse(controle.ui.value.ocorrencia!!.podeSerAvaliada)
    }

    // ------------------------------------------------------------------ SD10

    @Test
    fun `SD10 - acompanhar pelo protocolo ja traz a primeira notificacao`() = runTest {
        gateway.respostaNotificacoes = Result.success(listOf(notificacaoExemplo()))

        val resultado = ocorrencias.processaReceberNotificacao("SOS-2026-00007")

        assertTrue(resultado.getOrThrow())
        assertEquals("SOS-2026-00007", gateway.inscricoes.single())
        assertEquals(1, ocorrencias.notificacoes.value!!.size)
    }

    @Test
    fun `SD10 - abrir a notificacao marca como lida`() {
        gateway.respostaNotificacoes = Result.success(listOf(notificacaoExemplo("n1"), notificacaoExemplo("n2", lida = true)))
        val controle = NotificacoesControle(ocorrencias)
        assertEquals(1, controle.ui.value.naoLidas)

        controle.abrir(controle.ui.value.notificacoes!!.first())

        assertEquals(0, controle.ui.value.naoLidas)
        assertEquals(listOf("n1"), gateway.lidas)
    }

    @Test
    fun `SD10 - detalhes de uma ocorrencia de outro cidadao mostram so o acompanhamento`() {
        gateway.respostaAcompanhamento = Result.success(Acompanhamento("SOS-2026-00007", StatusOcorrencia.EA, emptyList()))

        val controle = DetalheControle(null, ocorrencias, protocolo = "SOS-2026-00007")

        assertTrue(controle.ui.value.deOutroCidadao)
        assertEquals(StatusOcorrencia.EA, controle.ui.value.acompanhamento?.status)
    }

    @Test
    fun `SD08 para SD10 - acompanhar a ocorrencia duplicada`() {
        gateway.respostaRegistro = Result.failure(FalhaApi(TipoFalhaApi.CONFLITO, "Já registrado.", "OCORRENCIA_DUPLICADA", "SOS-2026-00007"))
        gps.atual = Local(-3.13, -60.02)
        val controle = RegistrarControle(ocorrencias, gps, ProcessadorFotoFalso())
        controle.aoEscolherFoto("content://foto")
        controle.aoEscolherCategoria(Categoria.BURACO)
        controle.aoAlterarDescricao("Buraco grande na rua")
        controle.usarMinhaLocalizacao()
        controle.enviar()

        controle.acompanharDuplicada()

        assertEquals("SOS-2026-00007", gateway.inscricoes.single())
        assertEquals("SOS-2026-00007", controle.ui.value.abrirProtocolo)
        assertNull(controle.ui.value.duplicada)
    }

    // ------------------------------------------------------------------ SD11

    @Test
    fun `SD11 - o mapa carrega ao abrir e de novo ao filtrar`() {
        mapaGateway.resposta = Result.success(listOf(marcadorExemplo()))
        val controle = MapaTelaControle(MapaControle(mapaGateway), ocorrencias, gps)

        assertEquals(1, controle.ui.value.marcadores.size)
        controle.aoFiltrar(Categoria.ILUMINACAO)

        assertEquals(Categoria.ILUMINACAO, mapaGateway.consultas.last().second)
        assertEquals(2, mapaGateway.consultas.size)
    }

    @Test
    fun `SD11 - mover pouco o mapa nao refaz a busca, mover bastante refaz`() {
        val controle = MapaTelaControle(MapaControle(mapaGateway), ocorrencias, gps)
        val area = controle.ui.value.area

        controle.aoMoverMapa(area.copy(centro = area.centro.copy(latitude = area.centro.latitude + 0.0001)))
        assertEquals(1, mapaGateway.consultas.size)

        controle.aoMoverMapa(AreaMapa(Local(-3.05, -60.0), 5_000.0))
        assertEquals(2, mapaGateway.consultas.size)
    }

    @Test
    fun `SD11 - GPS centraliza o mapa e o raio e limitado a 20 km`() {
        gps.atual = Local(-3.09, -60.01)
        val controle = MapaTelaControle(MapaControle(mapaGateway), ocorrencias, gps)

        controle.centralizarNoGps()
        controle.aoMoverMapa(AreaMapa(Local(-3.0, -60.0), 80_000.0))

        assertEquals(-3.09, controle.ui.value.foco.latitude, 0.0)
        assertEquals(20_000.0, mapaGateway.consultas.last().first.raioMetros, 0.0)
    }

    @Test
    fun `SD11 para SD10 - tambem vejo esse problema`() {
        mapaGateway.resposta = Result.success(listOf(marcadorExemplo("o9", 9)))
        val controle = MapaTelaControle(MapaControle(mapaGateway), ocorrencias, gps)
        controle.aoSelecionar("o9")
        assertFalse(controle.ui.value.selecionadoEhMeu)

        controle.tambemVejo()

        assertEquals("SOS-2026-00009", gateway.inscricoes.single())
        assertTrue("SOS-2026-00009" in controle.ui.value.acompanhando)
        assertEquals("Pronto! Você vai receber as atualizações deste problema.", controle.ui.value.aviso)
    }

    // ------------------------------------------------------------------ SD07

    private val maria = Usuario("c1", "Maria Silva", "maria@email.com", Perfil.CIDADAO, "92991234567")

    private fun sessaoComMaria(): SessaoControle {
        val autenticacao = GatewayFalso().apply { respostaLogin = Result.success(SessaoAutenticada("tk", maria)) }
        return SessaoControle(autenticacao, ArmazenamentoFalso())
    }

    @Test
    fun `SD07 - editar envia nome e telefone e atualiza a sessao`() = runTest {
        val sessao = sessaoComMaria()
        sessao.entrar(br.com.sosmanaus.app.entidade.Credenciais("maria@email.com", "sos12345"))
        val cidadaoGateway = CidadaoGatewayFalso()
        val novo = maria.copy(nome = "Maria S. Silva", telefone = null)
        cidadaoGateway.respostaEdicao = Result.success(novo)

        val resultado = CidadaoControle(cidadaoGateway, sessao).editarInformacao(maria, EdicaoCidadao("  Maria   S. Silva ", ""))

        assertTrue(resultado is ResultadoEdicao.Sucesso)
        assertEquals("Maria S. Silva" to null, cidadaoGateway.edicoes.single())
        assertEquals("Maria S. Silva", (sessao.estado.value as EstadoSessao.Logado).usuario.nome)
    }

    @Test
    fun `SD07 - sem alteracao nao chama a API e telefone invalido nao sai do app`() = runTest {
        val cidadaoGateway = CidadaoGatewayFalso()
        val controle = CidadaoControle(cidadaoGateway, sessaoComMaria())

        assertEquals(ResultadoEdicao.SemAlteracao, controle.editarInformacao(maria, EdicaoCidadao.de(maria)))
        val recusado = controle.editarInformacao(maria, EdicaoCidadao("Maria Silva", "123")) as ResultadoEdicao.Recusado
        assertEquals("Informe o telefone com DDD.", recusado.erros.telefone)
        assertTrue(cidadaoGateway.edicoes.isEmpty())
    }

    @Test
    fun `SD07 - tela de edicao conclui com aviso`() {
        val cidadaoGateway = CidadaoGatewayFalso().apply { respostaEdicao = Result.success(maria.copy(nome = "Maria Souza")) }
        val controle = EditarPerfilControle(CidadaoControle(cidadaoGateway, sessaoComMaria()), maria)

        controle.aoAlterarNome("Maria Souza")
        controle.salvar()

        assertEquals("Seus dados foram atualizados.", controle.ui.value.concluido)
    }
}
