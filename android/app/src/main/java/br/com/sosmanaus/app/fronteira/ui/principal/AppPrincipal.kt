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
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import br.com.sosmanaus.app.entidade.Usuario
import br.com.sosmanaus.app.fronteira.ui.componentes.EmBreveScreen
import br.com.sosmanaus.app.fronteira.ui.inicio.InicioScreen
import br.com.sosmanaus.app.fronteira.ui.perfil.PerfilScreen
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

/**
 * FRONTEIRA: estrutura do app depois do login (ator Cidadão).
 * Barra inferior com as abas do protótipo e a área onde cada tela aparece.
 */
@Composable
fun AppPrincipal(usuario: Usuario, onSair: () -> Unit) {
    val nav = rememberNavController()
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val avisar: (String) -> Unit = { texto ->
        scope.launch {
            snackbar.currentSnackbarData?.dismiss()
            snackbar.showSnackbar(texto)
        }
    }

    Scaffold(
        containerColor = Fundo,
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = { BarraInferior(nav) },
    ) { padding ->
        NavHost(nav, startDestination = Aba.INICIO.rota, modifier = Modifier.padding(padding)) {
            composable(Aba.INICIO.rota) {
                InicioScreen(
                    usuario = usuario,
                    onRegistrar = { nav.irParaAba(Aba.REGISTRAR) },
                    onVerMapa = { nav.irParaAba(Aba.MAPA) },
                    onVerSolicitacoes = { nav.irParaAba(Aba.SOLICITACOES) },
                )
            }
            composable(Aba.MAPA.rota) {
                EmBreveScreen("Mapa das ocorrências", "Veja os problemas registrados perto de você.", Aba.MAPA.icone)
            }
            composable(Aba.REGISTRAR.rota) {
                EmBreveScreen("Registrar problema", "Tire uma foto, escolha a categoria e envie com a localização do GPS.", Aba.REGISTRAR.icone)
            }
            composable(Aba.SOLICITACOES.rota) {
                EmBreveScreen("Minhas solicitações", "Acompanhe o protocolo e o status de cada ocorrência que você enviou.", Aba.SOLICITACOES.icone)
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

@Composable
private fun BarraInferior(nav: NavHostController) {
    val entrada by nav.currentBackStackEntryAsState()
    val rotaAtual = entrada?.destination?.route

    NavigationBar(containerColor = Branco, tonalElevation = 0.dp) {
        Aba.entries.forEach { aba ->
            val selecionada = rotaAtual == aba.rota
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
