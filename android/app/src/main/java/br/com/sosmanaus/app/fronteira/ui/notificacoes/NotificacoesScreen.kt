package br.com.sosmanaus.app.fronteira.ui.notificacoes

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.NotificationsNone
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
import br.com.sosmanaus.app.controle.NotificacoesControle
import br.com.sosmanaus.app.entidade.Notificacao
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.CabecalhoComVoltar
import br.com.sosmanaus.app.fronteira.ui.componentes.cor
import br.com.sosmanaus.app.fronteira.ui.componentes.corFundo
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro

/**
 * FRONTEIRA F-OCORRÊNCIA com o ator Usuário do app: caixa de notificações (UC10 / SD10).
 * Cada mudança de status (SD13) das ocorrências que o cidadão acompanha chega aqui
 * como E-NOTIFICAÇÃO. Tocar abre a ocorrência e marca como lida.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotificacoesScreen(controle: NotificacoesControle, onVoltar: () -> Unit, onAbrir: (Notificacao) -> Unit) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val lista = ui.notificacoes

    Column(
        Modifier
            .fillMaxSize()
            .background(Fundo),
    ) {
        CabecalhoComVoltar("Notificações", onVoltar)
        PullToRefreshBox(
            isRefreshing = ui.atualizando && lista != null,
            onRefresh = controle::atualizar,
            modifier = Modifier.fillMaxSize(),
        ) {
            LazyColumn(
                contentPadding = PaddingValues(start = 20.dp, end = 20.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxSize(),
            ) {
                ui.erro?.let { erro -> item { AlertaErro(erro) } }
                when {
                    lista == null -> item {
                        Box(Modifier.fillMaxWidth().padding(top = 48.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(color = Verde)
                        }
                    }

                    lista.isEmpty() -> item { SemNotificacoes() }

                    else -> items(lista, key = { it.id }) { notificacao ->
                        LinhaNotificacao(notificacao, onClick = {
                            controle.abrir(notificacao)
                            onAbrir(notificacao)
                        })
                    }
                }
            }
        }
    }
}

@Composable
private fun LinhaNotificacao(notificacao: Notificacao, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(if (notificacao.lida) Branco else VerdeClaro.copy(alpha = 0.5f))
            .border(1.dp, Borda, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(notificacao.status.corFundo),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Outlined.NotificationsNone, contentDescription = null, tint = notificacao.status.cor, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(
                notificacao.mensagem,
                color = Texto,
                fontWeight = if (notificacao.lida) FontWeight.Normal else FontWeight.SemiBold,
                fontSize = 14.sp,
            )
            Text(notificacao.quando(), fontSize = 12.sp, color = TextoSuave, modifier = Modifier.padding(top = 2.dp))
        }
        if (!notificacao.lida) {
            Spacer(Modifier.width(8.dp))
            Box(
                Modifier
                    .size(10.dp)
                    .clip(CircleShape)
                    .background(Verde),
            )
        }
    }
}

@Composable
private fun SemNotificacoes() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 48.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier
                .size(88.dp)
                .clip(CircleShape)
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Outlined.NotificationsNone, contentDescription = null, tint = Verde, modifier = Modifier.size(44.dp)) }
        Spacer(Modifier.height(16.dp))
        Text("Nenhuma notificação", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Texto)
        Text(
            "Quando a prefeitura atualizar uma ocorrência que você acompanha, o aviso aparece aqui.",
            color = TextoSuave,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 6.dp),
        )
    }
}
