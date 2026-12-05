package br.com.sosmanaus.app.fronteira.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import br.com.sosmanaus.app.AppContainer
import br.com.sosmanaus.app.controle.CadastroControle
import br.com.sosmanaus.app.controle.LoginControle
import br.com.sosmanaus.app.entidade.EstadoSessao
import br.com.sosmanaus.app.fronteira.ui.cadastro.CadastroScreen
import br.com.sosmanaus.app.fronteira.ui.login.LoginScreen
import br.com.sosmanaus.app.fronteira.ui.principal.AppPrincipal
import kotlinx.coroutines.launch

/**
 * FRONTEIRA: decide o que mostrar conforme o estado publicado pelo SessaoControle.
 *   Deslogado → telas de acesso (Login – SD01, Criar conta – SD04)
 *   Logado    → app principal com a barra inferior
 */
@Composable
fun NavegacaoSosManaus(container: AppContainer) {
    val sessao = container.sessaoControle
    val estado by sessao.estado.collectAsStateWithLifecycle()
    val scope = rememberCoroutineScope()

    // Ao abrir o app, tenta restaurar o login salvo
    LaunchedEffect(Unit) { sessao.restaurar() }

    when (val atual = estado) {
        EstadoSessao.Carregando -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
        }

        EstadoSessao.Deslogado -> TelasDeAcesso(container)

        is EstadoSessao.Logado -> AppPrincipal(
            container = container,
            usuario = atual.usuario,
            onSair = { scope.launch { sessao.sair() } },
        )
    }
}

/** Login e Criar conta, com as abas do protótipo alternando entre os dois. */
@Composable
private fun TelasDeAcesso(container: AppContainer) {
    val nav = rememberNavController()
    val sessao = container.sessaoControle
    val avisoSessao by sessao.aviso.collectAsStateWithLifecycle()
    var avisoLocal by remember { mutableStateOf<String?>(null) }

    NavHost(nav, startDestination = ROTA_LOGIN) {
        composable(ROTA_LOGIN) {
            val controle: LoginControle = viewModel(factory = LoginControle.fabrica(sessao))
            LoginScreen(
                controle = controle,
                onCriarConta = { nav.navigate(ROTA_CADASTRO) { launchSingleTop = true } },
                aviso = avisoLocal ?: avisoSessao,
                onAvisoExibido = {
                    avisoLocal = null
                    sessao.limparAviso()
                },
            )
        }
        composable(ROTA_CADASTRO) {
            val controle: CadastroControle = viewModel(factory = CadastroControle.fabrica(container.cidadaoControle))
            CadastroScreen(
                controle = controle,
                onEntrar = { nav.popBackStack(ROTA_LOGIN, inclusive = false) },
                onContaCriadaSemLogin = { mensagem ->
                    avisoLocal = mensagem
                    nav.popBackStack(ROTA_LOGIN, inclusive = false)
                },
            )
        }
    }
}

private const val ROTA_LOGIN = "login"
private const val ROTA_CADASTRO = "cadastro"
