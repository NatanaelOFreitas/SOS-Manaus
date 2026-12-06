package br.com.sosmanaus.app.fronteira.ui.login

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.MailOutline
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.LoginControle
import br.com.sosmanaus.app.controle.LoginUiState
import br.com.sosmanaus.app.fronteira.ui.componentes.AbasAcesso
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoVerSenha
import br.com.sosmanaus.app.fronteira.ui.componentes.CampoTexto
import br.com.sosmanaus.app.fronteira.ui.componentes.CartaoAcesso
import br.com.sosmanaus.app.fronteira.ui.componentes.LogoSosManaus
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.SosManausTheme
import kotlinx.coroutines.launch

/**
 * FRONTEIRA F-USUÁRIO com o ator Cidadão: tela de login (UC01 / SD01).
 *
 * Só desenha o estado recebido do LoginControle e repassa os eventos do
 * usuário para ele. Não valida dados, não chama a API e não guarda token.
 *
 * @param aviso mensagem vinda de fora (sessão expirada, conta criada) mostrada uma vez.
 */
@Composable
fun LoginScreen(
    controle: LoginControle,
    onCriarConta: () -> Unit,
    aviso: String? = null,
    onAvisoExibido: () -> Unit = {},
) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    LaunchedEffect(aviso) {
        if (aviso != null) {
            snackbar.showSnackbar(aviso)
            onAvisoExibido()
        }
    }

    LoginConteudo(
        ui = ui,
        snackbar = snackbar,
        onEmailChange = controle::aoAlterarEmail,
        onSenhaChange = controle::aoAlterarSenha,
        onAlternarSenha = controle::alternarSenhaVisivel,
        onEntrar = controle::entrar,
        onCriarConta = onCriarConta,
        onEsqueciSenha = {
            scope.launch {
                snackbar.currentSnackbarData?.dismiss()
                snackbar.showSnackbar("A recuperação de senha será liberada em breve.")
            }
        },
    )
}

@Composable
private fun LoginConteudo(
    ui: LoginUiState,
    snackbar: SnackbarHostState,
    onEmailChange: (String) -> Unit,
    onSenhaChange: (String) -> Unit,
    onAlternarSenha: () -> Unit,
    onEntrar: () -> Unit,
    onCriarConta: () -> Unit,
    onEsqueciSenha: () -> Unit,
) {
    val focusManager = LocalFocusManager.current

    CartaoAcesso(snackbar) {
        LogoSosManaus()
        Spacer(Modifier.height(28.dp))

        AbasAcesso(criarContaSelecionada = false, onEntrar = {}, onCriarConta = onCriarConta)
        Spacer(Modifier.height(24.dp))

        if (ui.erroGeral != null) {
            AlertaErro(ui.erroGeral)
            Spacer(Modifier.height(16.dp))
        }

        CampoTexto(
            rotulo = "E-mail",
            valor = ui.email,
            onValorChange = onEmailChange,
            placeholder = "voce@email.com",
            icone = Icons.Outlined.MailOutline,
            erro = ui.erroEmail,
            habilitado = !ui.carregando,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
            keyboardActions = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Down) }),
        )
        Spacer(Modifier.height(18.dp))

        CampoTexto(
            rotulo = "Senha",
            valor = ui.senha,
            onValorChange = onSenhaChange,
            placeholder = "••••••••",
            icone = Icons.Outlined.Lock,
            erro = ui.erroSenha,
            habilitado = !ui.carregando,
            visualTransformation = if (ui.senhaVisivel) VisualTransformation.None else PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = {
                focusManager.clearFocus()
                onEntrar()
            }),
            trailing = { BotaoVerSenha(ui.senhaVisivel, onAlternarSenha) },
        )

        TextButton(onClick = onEsqueciSenha, modifier = Modifier.align(Alignment.End)) {
            Text("Esqueci minha senha", color = Azul, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(8.dp))

        BotaoPrincipal(
            texto = "Entrar",
            carregando = ui.carregando,
            onClick = {
                focusManager.clearFocus()
                onEntrar()
            },
        )
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFF1F4F2, heightDp = 760)
@Composable
private fun LoginPreview() {
    SosManausTheme {
        LoginConteudo(
            ui = LoginUiState(),
            snackbar = remember { SnackbarHostState() },
            onEmailChange = {},
            onSenhaChange = {},
            onAlternarSenha = {},
            onEntrar = {},
            onCriarConta = {},
            onEsqueciSenha = {},
        )
    }
}
