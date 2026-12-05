package br.com.sosmanaus.app.fronteira.ui.principal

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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import br.com.sosmanaus.app.AppContainer
import br.com.sosmanaus.app.controle.DetalheControle
import br.com.sosmanaus.app.controle.RegistrarControle
import br.com.sosmanaus.app.controle.SolicitacoesControle
import br.com.sosmanaus.app.entidade.Usuario
import br.com.sosmanaus.app.fronteira.ui.componentes.EmBreveScreen
import br.com.sosmanaus.app.fronteira.ui.inicio.InicioScreen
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
    const val DETALHE = "detalhe/{id}" // SD09

    fun enviada(id: String) = "enviada/$id"
    fun detalhe(id: String) = "detalhe/$id"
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

    // A lista de ocorrências guardada é sempre a do cidadão logado
    LaunchedEffect(usuario.id) { ocorrencias.iniciarSessao(usuario.id) }

    Scaffold(
        containerColor = Fundo,
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = { BarraInferior(nav) },
    ) { padding ->
        NavHost(nav, startDestination = Aba.INICIO.rota, modifier = Modifier.padding(padding)) {
            composable(Aba.INICIO.rota) {
                val solicitacoes: SolicitacoesControle = viewModel(factory = SolicitacoesControle.fabrica(ocorrencias))
                val estado by solicitacoes.ui.collectAsStateWithLifecycle()
                InicioScreen(
                    usuario = usuario,
                    recentes = estado.ocorrencias,
                    onRegistrar = { nav.irParaAba(Aba.REGISTRAR) },
                    onVerMapa = { nav.irParaAba(Aba.MAPA) },
                    onVerSolicitacoes = { nav.irParaAba(Aba.SOLICITACOES) },
                    onAbrirOcorrencia = { id -> nav.navigate(Rota.detalhe(id)) },
                )
            }
            composable(Aba.MAPA.rota) {
                EmBreveScreen("Mapa das ocorrências", "Veja os problemas registrados perto de você.", Aba.MAPA.icone)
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
                )
            }
            composable(Rota.ENVIADA) { entrada ->
                val id = entrada.arguments?.getString("id").orEmpty()
                OcorrenciaEnviadaScreen(
                    ocorrencia = ocorrencias.buscarNaLista(id),
                    onAcompanhar = { nav.navigate(Rota.detalhe(id)) { popUpTo(Rota.ENVIADA) { inclusive = true } } },
                    onInicio = { nav.irParaAba(Aba.INICIO) },
                )
            }
            composable(Aba.SOLICITACOES.rota) {
                val controle: SolicitacoesControle = viewModel(factory = SolicitacoesControle.fabrica(ocorrencias))
                SolicitacoesScreen(
                    controle = controle,
                    onAbrir = { id -> nav.navigate(Rota.detalhe(id)) },
                    onRegistrar = { nav.irParaAba(Aba.REGISTRAR) },
                )
            }
            composable(Rota.DETALHE) { entrada ->
                val id = entrada.arguments?.getString("id").orEmpty()
                val controle: DetalheControle = viewModel(factory = DetalheControle.fabrica(id, ocorrencias))
                DetalheScreen(
                    controle = controle,
                    onVoltar = { if (!nav.popBackStack()) nav.irParaAba(Aba.SOLICITACOES) },
                )
            }
            composable(Aba.PERFIL.rota) {
                PerfilScreen(
                    usuario = usuario,
                    onEditar = { avisar("A edição dos seus dados será liberada na próxima etapa do projeto.") },
                    onSair = onSair,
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

/** Qual aba fica acesa: as telas de ocorrência pertencem a "Solicitações". */
private fun abaDaRota(rota: String?): Aba? = when {
    rota == null -> null
    rota == Rota.ENVIADA || rota == Rota.DETALHE -> Aba.SOLICITACOES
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
