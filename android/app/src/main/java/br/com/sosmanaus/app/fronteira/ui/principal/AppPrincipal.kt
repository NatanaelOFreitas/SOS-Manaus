package br.com.sosmanaus.app.fronteira.ui.principal

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ListAlt
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import br.com.sosmanaus.app.AppContainer
import br.com.sosmanaus.app.controle.DetalheControle
import br.com.sosmanaus.app.controle.EditarPerfilControle
import br.com.sosmanaus.app.controle.MapaTelaControle
import br.com.sosmanaus.app.controle.NotificacoesControle
import br.com.sosmanaus.app.controle.RegistrarControle
import br.com.sosmanaus.app.controle.SolicitacoesControle
import br.com.sosmanaus.app.entidade.Usuario
import br.com.sosmanaus.app.fronteira.ui.inicio.InicioScreen
import br.com.sosmanaus.app.fronteira.ui.mapa.MapaScreen
import br.com.sosmanaus.app.fronteira.ui.notificacoes.NotificacoesScreen
import br.com.sosmanaus.app.fronteira.ui.perfil.EditarPerfilScreen
import br.com.sosmanaus.app.fronteira.ui.perfil.PerfilScreen
import br.com.sosmanaus.app.fronteira.ui.registrar.OcorrenciaEnviadaScreen
import br.com.sosmanaus.app.fronteira.ui.registrar.RegistrarScreen
import br.com.sosmanaus.app.fronteira.ui.solicitacoes.DetalheScreen
import br.com.sosmanaus.app.fronteira.ui.solicitacoes.SolicitacoesScreen
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro
import kotlinx.coroutines.launch

/** As 5 abas da navegação inferior do protótipo, com o caso de uso de cada uma. */
enum class Aba(val rota: String, val rotulo: String, val icone: ImageVector) {
    INICIO("inicio", "Início", Icons.Outlined.Home),
    MAPA("mapa", "Mapa", Icons.Outlined.Map), // UC11 – SD11
    REGISTRAR("registrar", "Registrar", Icons.Filled.Add), // UC08 – SD08
    SOLICITACOES("solicitacoes", "Solicitações", Icons.AutoMirrored.Outlined.ListAlt), // UC05 / UC09
    PERFIL("perfil", "Perfil", Icons.Outlined.Person), // UC07 – SD07
}

/** Telas abertas por cima das abas. */
private object Rota {
    const val ENVIADA = "enviada/{id}" // fim do SD08
    const val DETALHE = "detalhe?id={id}&protocolo={protocolo}" // SD09 (+ SD06; SD10 pelo protocolo)
    const val NOTIFICACOES = "notificacoes" // SD10
    const val EDITAR_PERFIL = "perfil/editar" // SD07

    fun enviada(id: String) = "enviada/$id"

    /** Pelo id (ocorrência do cidadão) ou pelo protocolo (ocorrência que ele acompanha). */
    fun detalhe(id: String? = null, protocolo: String? = null): String =
        "detalhe?" + listOfNotNull(id?.let { "id=${Uri.encode(it)}" }, protocolo?.let { "protocolo=${Uri.encode(it)}" }).joinToString("&")
}

/**
 * FRONTEIRA: estrutura do app depois do login (ator Cidadão).
 * Barra inferior com as abas do protótipo e a área onde cada tela aparece.
 */
@Composable
fun AppPrincipal(container: AppContainer, usuario: Usuario, onSair: () -> Unit) {
    val nav = rememberNavController()
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val avisar: (String) -> Unit = { texto ->
        scope.launch {
            snackbar.currentSnackbarData?.dismiss()
            snackbar.showSnackbar(texto)
        }
    }
    val ocorrencias = container.ocorrenciaControle
    val notificacoes by ocorrencias.notificacoes.collectAsStateWithLifecycle()

    // As listas guardadas (ocorrências, notificações) são sempre as do cidadão logado
    LaunchedEffect(usuario.id) { ocorrencias.iniciarSessao(usuario.id) }

    Scaffold(
        containerColor = Fundo,
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = { BarraInferior(nav) },
    ) { padding ->
        NavHost(nav, startDestination = Aba.INICIO.rota, modifier = Modifier.padding(padding)) {
            composable(Aba.INICIO.rota) {
                val solicitacoes: SolicitacoesControle = viewModel(factory = SolicitacoesControle.fabrica(ocorrencias))
                val mapa: MapaTelaControle = viewModel(
                    factory = MapaTelaControle.fabrica(container.mapaControle, ocorrencias, container.localizacao),
                )
                val estado by solicitacoes.ui.collectAsStateWithLifecycle()
                val estadoMapa by mapa.ui.collectAsStateWithLifecycle()
                val contexto = LocalContext.current
                // SD10: sem push (FCM) ainda, a caixa é atualizada sempre que o Início aparece
                LaunchedEffect(Unit) { ocorrencias.atualizarNotificacoes() }
                // SD11: o mapa pequeno mostra os arredores do cidadão, se a localização já foi permitida
                LaunchedEffect(Unit) {
                    val permitido = ContextCompat.checkSelfPermission(contexto, Manifest.permission.ACCESS_FINE_LOCATION) ==
                        PackageManager.PERMISSION_GRANTED ||
                        ContextCompat.checkSelfPermission(contexto, Manifest.permission.ACCESS_COARSE_LOCATION) ==
                        PackageManager.PERMISSION_GRANTED
                    if (permitido && estadoMapa.foco == br.com.sosmanaus.app.entidade.Local.CENTRO_DE_MANAUS) mapa.centralizarNoGps()
                }
                InicioScreen(
                    usuario = usuario,
                    recentes = estado.ocorrencias,
                    naoLidas = notificacoes?.count { !it.lida } ?: 0,
                    centroMapa = estadoMapa.area.centro,
                    proximas = estadoMapa.marcadores,
                    onRegistrar = { nav.irParaAba(Aba.REGISTRAR) },
                    onVerMapa = { nav.irParaAba(Aba.MAPA) },
                    onVerSolicitacoes = { nav.irParaAba(Aba.SOLICITACOES) },
                    onAbrirOcorrencia = { id -> nav.navigate(Rota.detalhe(id = id)) },
                    onNotificacoes = { nav.navigate(Rota.NOTIFICACOES) },
                )
            }
            composable(Aba.MAPA.rota) {
                val controle: MapaTelaControle = viewModel(
                    factory = MapaTelaControle.fabrica(container.mapaControle, ocorrencias, container.localizacao),
                )
                MapaScreen(
                    controle = controle,
                    onAbrirMinha = { id -> nav.navigate(Rota.detalhe(id = id)) },
                    onAbrirAcompanhamento = { protocolo -> nav.navigate(Rota.detalhe(protocolo = protocolo)) },
                    onAviso = avisar,
                )
            }
            composable(Aba.REGISTRAR.rota) {
                val controle: RegistrarControle = viewModel(
                    factory = RegistrarControle.fabrica(ocorrencias, container.localizacao, container.processadorFoto),
                )
                RegistrarScreen(
                    controle = controle,
                    onRegistrada = { id ->
                        // Troca o formulário pela confirmação: voltar não reabre o formulário enviado
                        nav.navigate(Rota.enviada(id)) { popUpTo(Aba.REGISTRAR.rota) { inclusive = true } }
                    },
                    onAcompanharProtocolo = { protocolo ->
                        avisar("Pronto! Você vai receber as atualizações deste problema.")
                        nav.navigate(Rota.detalhe(protocolo = protocolo))
                    },
                )
            }
            composable(Rota.ENVIADA) { entrada ->
                val id = entrada.arguments?.getString("id").orEmpty()
                OcorrenciaEnviadaScreen(
                    ocorrencia = ocorrencias.buscarNaLista(id),
                    onAcompanhar = { nav.navigate(Rota.detalhe(id = id)) { popUpTo(Rota.ENVIADA) { inclusive = true } } },
                    onInicio = { nav.irParaAba(Aba.INICIO) },
                )
            }
            composable(Aba.SOLICITACOES.rota) {
                val controle: SolicitacoesControle = viewModel(factory = SolicitacoesControle.fabrica(ocorrencias))
                SolicitacoesScreen(
                    controle = controle,
                    onAbrir = { id -> nav.navigate(Rota.detalhe(id = id)) },
                    onRegistrar = { nav.irParaAba(Aba.REGISTRAR) },
                )
            }
            composable(
                Rota.DETALHE,
                arguments = listOf(
                    navArgument("id") {
                        type = NavType.StringType
                        nullable = true
                        defaultValue = null
                    },
                    navArgument("protocolo") {
                        type = NavType.StringType
                        nullable = true
                        defaultValue = null
                    },
                ),
            ) { entrada ->
                val id = entrada.arguments?.getString("id")
                val protocolo = entrada.arguments?.getString("protocolo")
                val controle: DetalheControle = viewModel(factory = DetalheControle.fabrica(id, protocolo, ocorrencias))
                DetalheScreen(
                    controle = controle,
                    onVoltar = { if (!nav.popBackStack()) nav.irParaAba(Aba.SOLICITACOES) },
                    onAviso = avisar,
                )
            }
            composable(Rota.NOTIFICACOES) {
                val controle: NotificacoesControle = viewModel(factory = NotificacoesControle.fabrica(ocorrencias))
                NotificacoesScreen(
                    controle = controle,
                    onVoltar = { nav.popBackStack() },
                    onAbrir = { notificacao ->
                        nav.navigate(Rota.detalhe(id = notificacao.ocorrenciaId, protocolo = notificacao.protocolo))
                    },
                )
            }
            composable(Aba.PERFIL.rota) {
                PerfilScreen(
                    usuario = usuario,
                    onEditar = { nav.navigate(Rota.EDITAR_PERFIL) },
                    onSair = onSair,
                )
            }
            composable(Rota.EDITAR_PERFIL) {
                val controle: EditarPerfilControle = viewModel(factory = EditarPerfilControle.fabrica(container.cidadaoControle, usuario))
                EditarPerfilScreen(
                    controle = controle,
                    email = usuario.email,
                    onVoltar = { nav.popBackStack() },
                    onConcluido = { mensagem ->
                        avisar(mensagem)
                        nav.popBackStack()
                    },
                )
            }
        }
    }
}

/** Troca de aba sem empilhar telas: voltar sempre leva ao Início, como nos apps comuns. */
private fun NavHostController.irParaAba(aba: Aba) {
    navigate(aba.rota) {
        popUpTo(graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}

/** Qual aba fica acesa: as telas abertas por cima pertencem à aba de onde vieram. */
private fun abaDaRota(rota: String?): Aba? = when (rota) {
    null -> null
    Rota.ENVIADA, Rota.DETALHE -> Aba.SOLICITACOES
    Rota.NOTIFICACOES -> Aba.INICIO
    Rota.EDITAR_PERFIL -> Aba.PERFIL
    else -> Aba.entries.firstOrNull { it.rota == rota }
}

@Composable
private fun BarraInferior(nav: NavHostController) {
    val entrada by nav.currentBackStackEntryAsState()
    val abaAtual = abaDaRota(entrada?.destination?.route)

    NavigationBar(containerColor = Branco, tonalElevation = 0.dp) {
        Aba.entries.forEach { aba ->
            val selecionada = abaAtual == aba
            NavigationBarItem(
                selected = selecionada,
                onClick = { nav.irParaAba(aba) },
                icon = {
                    if (aba == Aba.REGISTRAR) {
                        // Ação principal do app em destaque, como no protótipo
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .background(Verde),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(aba.icone, contentDescription = aba.rotulo, tint = Branco, modifier = Modifier.size(26.dp))
                        }
                    } else {
                        Icon(aba.icone, contentDescription = aba.rotulo)
                    }
                },
                label = {
                    Text(aba.rotulo, fontSize = 11.sp, fontWeight = if (selecionada) FontWeight.Bold else FontWeight.Medium)
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = Verde,
                    selectedTextColor = Verde,
                    indicatorColor = if (aba == Aba.REGISTRAR) Branco else VerdeClaro,
                    unselectedIconColor = TextoSuave,
                    unselectedTextColor = TextoSuave,
                ),
            )
        }
    }
}
