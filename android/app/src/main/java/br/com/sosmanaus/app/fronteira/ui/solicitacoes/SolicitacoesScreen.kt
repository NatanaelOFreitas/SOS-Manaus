package br.com.sosmanaus.app.fronteira.ui.solicitacoes

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ListAlt
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.SolicitacoesControle
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.CartaoOcorrencia
import br.com.sosmanaus.app.fronteira.ui.componentes.TituloTela
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro

/**
 * FRONTEIRA F-OCORRÊNCIA com o ator Cidadão: "Minhas solicitações" (UC05 / SD05 / VCP05).
 * 1: solicitaVisualizarOcorrenciasCidadao() → SolicitacoesControle → C-OCORRÊNCIA.
 * Puxar a lista para baixo atualiza; tocar num cartão abre os detalhes (SD09).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SolicitacoesScreen(controle: SolicitacoesControle, onAbrir: (idOcorrencia: String) -> Unit, onRegistrar: () -> Unit) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val lista = ui.ocorrencias

    PullToRefreshBox(
        isRefreshing = ui.atualizando && lista != null,
        onRefresh = controle::atualizar,
        modifier = Modifier
            .fillMaxSize()
            .background(Fundo),
    ) {
        LazyColumn(
            contentPadding = PaddingValues(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.fillMaxSize(),
        ) {
            item {
                TituloTela(
                    "Minhas solicitações",
                    lista?.let { if (it.size == 1) "1 ocorrência registrada" else "${it.size} ocorrências registradas" },
                )
            }
            ui.erro?.let { erro -> item { AlertaErro(erro) } }

            when {
                lista == null -> item {
                    Box(Modifier.fillMaxWidth().padding(top = 48.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = Verde)
                    }
                }

                lista.isEmpty() -> item { ListaVazia(onRegistrar) }

                else -> items(lista, key = { it.id }) { ocorrencia ->
                    CartaoOcorrencia(ocorrencia, onClick = { onAbrir(ocorrencia.id) })
                }
            }
        }
    }
}

@Composable
private fun ListaVazia(onRegistrar: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier
                .size(88.dp)
                .clip(CircleShape)
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.AutoMirrored.Outlined.ListAlt, contentDescription = null, tint = Verde, modifier = Modifier.size(44.dp)) }
        Spacer(Modifier.height(16.dp))
        Text("Nenhuma solicitação ainda", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Texto)
        Text(
            "Quando você registrar um problema, ele aparece aqui com o protocolo e o status.",
            color = TextoSuave,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp, bottom = 20.dp),
        )
        BotaoPrincipal(texto = "Registrar problema", icone = Icons.Outlined.PhotoCamera, onClick = onRegistrar)
    }
}
