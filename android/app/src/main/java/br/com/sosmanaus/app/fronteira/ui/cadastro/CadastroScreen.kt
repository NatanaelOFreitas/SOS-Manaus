package br.com.sosmanaus.app.fronteira.ui.cadastro

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.MailOutline
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.CadastroControle
import br.com.sosmanaus.app.controle.CadastroUiState
import br.com.sosmanaus.app.fronteira.ui.componentes.AbasAcesso
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoVerSenha
import br.com.sosmanaus.app.fronteira.ui.componentes.CampoTexto
import br.com.sosmanaus.app.fronteira.ui.componentes.CartaoAcesso
import br.com.sosmanaus.app.fronteira.ui.componentes.LogoSosManaus
import br.com.sosmanaus.app.fronteira.ui.tema.SosManausTheme
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave

/**
 * FRONTEIRA F-CIDADÃO com o ator Cidadão: tela "Criar conta" (UC04 / SD04 / VCP04).
 *
 * 1: inserirCadastroCidadao(login, senha) → CadastroControle → C-CIDADÃO.
 * Quando a conta é criada a sessão é aberta e a navegação leva ao app.
 *
 * @param onContaCriadaSemLogin raro: conta criada mas o login automático falhou; volta ao login com o aviso.
 */
@Composable
fun CadastroScreen(controle: CadastroControle, onEntrar: () -> Unit, onContaCriadaSemLogin: (String) -> Unit) {
    val ui by controle.ui.collectAsStateWithLifecycle()

    LaunchedEffect(ui.contaCriada) {
        ui.contaCriada?.let {
            controle.avisoContaCriadaExibido()
            onContaCriadaSemLogin(it)
        }
    }

    CadastroConteudo(
        ui = ui,
        onNomeChange = controle::aoAlterarNome,
        onEmailChange = controle::aoAlterarEmail,
        onTelefoneChange = controle::aoAlterarTelefone,
        onSenhaChange = controle::aoAlterarSenha,
        onConfirmacaoChange = controle::aoAlterarConfirmacao,
        onAlternarSenha = controle::alternarSenhaVisivel,
        onCadastrar = controle::cadastrar,
        onEntrar = onEntrar,
    )
}

@Composable
private fun CadastroConteudo(
    ui: CadastroUiState,
    onNomeChange: (String) -> Unit,
    onEmailChange: (String) -> Unit,
    onTelefoneChange: (String) -> Unit,
    onSenhaChange: (String) -> Unit,
    onConfirmacaoChange: (String) -> Unit,
    onAlternarSenha: () -> Unit,
    onCadastrar: () -> Unit,
    onEntrar: () -> Unit,
) {
    val focusManager = LocalFocusManager.current
    val proximo = KeyboardActions(onNext = { focusManager.moveFocus(FocusDirection.Down) })
    val senhaTransformacao = if (ui.senhaVisivel) VisualTransformation.None else PasswordVisualTransformation()
    val habilitado = !ui.carregando

    CartaoAcesso(remember { SnackbarHostState() }) {
        LogoSosManaus()
        Spacer(Modifier.height(28.dp))

        AbasAcesso(criarContaSelecionada = true, onEntrar = onEntrar, onCriarConta = {})
        Spacer(Modifier.height(20.dp))

        Text(
            "Crie sua conta para registrar e acompanhar os problemas da sua rua.",
            color = TextoSuave,
            fontSize = 14.sp,
        )
        Spacer(Modifier.height(20.dp))

        if (ui.erroGeral != null) {
            AlertaErro(ui.erroGeral)
            Spacer(Modifier.height(16.dp))
        }

        CampoTexto(
            rotulo = "Nome completo",
            valor = ui.nome,
            onValorChange = onNomeChange,
            placeholder = "Maria Silva",
            icone = Icons.Outlined.Person,
            erro = ui.erros.nome,
            habilitado = habilitado,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Next),
            keyboardActions = proximo,
        )
        Spacer(Modifier.height(16.dp))

        CampoTexto(
            rotulo = "E-mail",
            valor = ui.email,
            onValorChange = onEmailChange,
            placeholder = "voce@email.com",
            icone = Icons.Outlined.MailOutline,
            erro = ui.erros.email,
            habilitado = habilitado,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
            keyboardActions = proximo,
        )
        Spacer(Modifier.height(16.dp))

        CampoTexto(
            rotulo = "Telefone (opcional)",
            valor = ui.telefone,
            onValorChange = onTelefoneChange,
            placeholder = "(92) 99123-4567",
            icone = Icons.Outlined.Phone,
            erro = ui.erros.telefone,
            habilitado = habilitado,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone, imeAction = ImeAction.Next),
            keyboardActions = proximo,
        )
        Spacer(Modifier.height(16.dp))

        CampoTexto(
            rotulo = "Senha",
            valor = ui.senha,
            onValorChange = onSenhaChange,
            placeholder = "Mínimo de 6 caracteres",
            icone = Icons.Outlined.Lock,
            erro = ui.erros.senha,
            habilitado = habilitado,
            visualTransformation = senhaTransformacao,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Next),
            keyboardActions = proximo,
            trailing = { BotaoVerSenha(ui.senhaVisivel, onAlternarSenha) },
        )
        Spacer(Modifier.height(16.dp))

        CampoTexto(
            rotulo = "Confirmar senha",
            valor = ui.confirmacaoSenha,
            onValorChange = onConfirmacaoChange,
            placeholder = "Repita a senha",
            icone = Icons.Outlined.Lock,
            erro = ui.erros.confirmacaoSenha,
            habilitado = habilitado,
            visualTransformation = senhaTransformacao,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = {
                focusManager.clearFocus()
                onCadastrar()
            }),
        )
        Spacer(Modifier.height(24.dp))

        BotaoPrincipal(
            texto = "Criar conta",
            carregando = ui.carregando,
            onClick = {
                focusManager.clearFocus()
                onCadastrar()
            },
        )
    }
}

@Preview(showBackground = true, backgroundColor = 0xFFF1F4F2, heightDp = 900)
@Composable
private fun CadastroPreview() {
    SosManausTheme {
        CadastroConteudo(CadastroUiState(), {}, {}, {}, {}, {}, {}, {}, {})
    }
}
