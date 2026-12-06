package br.com.sosmanaus.app.fronteira.ui.registrar

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.TrackChanges
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.StatusSelo
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro

/**
 * FRONTEIRA: "Ocorrência Enviada" do protótipo (fim do SD08).
 * Mostra o protocolo gerado pelo sistema (RN01) e o status inicial Recebido.
 */
@Composable
fun OcorrenciaEnviadaScreen(ocorrencia: Ocorrencia?, onAcompanhar: () -> Unit, onInicio: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Fundo)
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Spacer(Modifier.height(24.dp))
        Box(
            modifier = Modifier
                .size(96.dp)
                .clip(CircleShape)
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) { Icon(Icons.Outlined.CheckCircle, contentDescription = null, tint = Verde, modifier = Modifier.size(56.dp)) }
        Spacer(Modifier.height(20.dp))
        Text(
            "Ocorrência registrada com sucesso!",
            fontSize = 22.sp,
            fontWeight = FontWeight.ExtraBold,
            color = Texto,
            textAlign = TextAlign.Center,
        )
        Text(
            "A prefeitura já recebeu o seu registro. Guarde o protocolo para acompanhar.",
            color = TextoSuave,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 8.dp),
        )
        Spacer(Modifier.height(24.dp))

        if (ocorrencia != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(20.dp))
                    .background(Branco)
                    .border(1.dp, Borda, RoundedCornerShape(20.dp))
                    .padding(20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text("Protocolo", fontSize = 13.sp, color = TextoSuave)
                Text("#${ocorrencia.protocolo}", fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = Azul)
                Spacer(Modifier.height(12.dp))
                Text("Status", fontSize = 13.sp, color = TextoSuave)
                Spacer(Modifier.height(4.dp))
                StatusSelo(ocorrencia.status)
            }
            Spacer(Modifier.height(24.dp))
            BotaoPrincipal(texto = "Acompanhar solicitação", icone = Icons.Outlined.TrackChanges, onClick = onAcompanhar)
        }
        TextButton(onClick = onInicio, modifier = Modifier.padding(top = 8.dp)) {
            Text("Voltar ao início", color = Verde, fontWeight = FontWeight.SemiBold)
        }
    }
}
