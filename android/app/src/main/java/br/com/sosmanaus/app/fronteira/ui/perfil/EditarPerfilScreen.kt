package br.com.sosmanaus.app.fronteira.ui.perfil

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.MailOutline
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.EditarPerfilControle
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.CabecalhoComVoltar
import br.com.sosmanaus.app.fronteira.ui.componentes.CampoTexto
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave

/**
 * FRONTEIRA F-CIDADÃO com o ator Cidadão: "Editar informações" (UC07 / SD07 / VCP07).
 * 1: editarInformacao() → EditarPerfilControle → C-CIDADÃO.editarInformacao.
 * O login (e-mail) não muda; telefone vazio apaga o telefone.
 */
@Composable
fun EditarPerfilScreen(controle: EditarPerfilControle, email: String, onVoltar: () -> Unit, onConcluido: (String) -> Unit) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val foco = LocalFocusManager.current

    LaunchedEffect(ui.concluido) { ui.concluido?.let(onConcluido) }

    Column(
        Modifier
            .fillMaxSize()
            .background(Fundo),
    ) {
        CabecalhoComVoltar("Editar informações", onVoltar)
        Column(
            Modifier
                .verticalScroll(rememberScrollState())
                .padding(start = 20.dp, end = 20.dp, bottom = 24.dp),
        ) {
            if (ui.erroGeral != null) {
                AlertaErro(ui.erroGeral!!)
                Spacer(Modifier.height(16.dp))
            }
            CampoTexto(
                rotulo = "Nome completo",
                valor = ui.nome,
                onValorChange = controle::aoAlterarNome,
                placeholder = "Maria Silva",
                icone = Icons.Outlined.Person,
                erro = ui.erros.nome,
                habilitado = !ui.salvando,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, imeAction = ImeAction.Next),
                keyboardActions = KeyboardActions(onNext = { foco.moveFocus(FocusDirection.Down) }),
            )
            Spacer(Modifier.height(16.dp))
            CampoTexto(
                rotulo = "Telefone (opcional)",
                valor = ui.telefone,
                onValorChange = controle::aoAlterarTelefone,
                placeholder = "(92) 99123-4567",
                icone = Icons.Outlined.Phone,
                erro = ui.erros.telefone,
                habilitado = !ui.salvando,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = {
                    foco.clearFocus()
                    controle.salvar()
                }),
            )
            Spacer(Modifier.height(16.dp))
            CampoTexto(
                rotulo = "E-mail",
                valor = email,
                onValorChange = {},
                placeholder = "",
                icone = Icons.Outlined.MailOutline,
                erro = null,
                habilitado = false,
                keyboardOptions = KeyboardOptions.Default,
            )
            Text(
                "O e-mail é o seu login e não pode ser alterado.",
                fontSize = 12.sp,
                color = TextoSuave,
                modifier = Modifier.padding(top = 4.dp, start = 4.dp),
            )
            Spacer(Modifier.height(28.dp))
            BotaoPrincipal(
                texto = "Salvar",
                icone = Icons.Outlined.Check,
                carregando = ui.salvando,
                onClick = {
                    foco.clearFocus()
                    controle.salvar()
                },
            )
        }
    }
}
