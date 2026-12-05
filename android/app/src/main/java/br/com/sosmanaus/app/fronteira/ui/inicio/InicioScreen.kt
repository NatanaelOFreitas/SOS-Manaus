package br.com.sosmanaus.app.fronteira.ui.inicio

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ListAlt
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.outlined.TrackChanges
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import br.com.sosmanaus.app.entidade.Perfil
import br.com.sosmanaus.app.entidade.Usuario
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.SosManausTheme
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro

/**
 * FRONTEIRA: Tela Inicial do protótipo (ator Cidadão).
 * Saudação, a ação principal "Registrar problema" (UC08) e atalhos para o mapa (UC11)
 * e as solicitações (UC05). O mapa pequeno e a lista de recentes entram nas próximas etapas.
 */
@Composable
fun InicioScreen(
    usuario: Usuario,
    onRegistrar: () -> Unit,
    onVerMapa: () -> Unit,
    onVerSolicitacoes: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Fundo)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
    ) {
        Text("Olá, ${usuario.primeiroNome}!", fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = Texto)
        Text("Juntos por uma Manaus melhor.", fontSize = 15.sp, color = TextoSuave, modifier = Modifier.padding(top = 4.dp))
        Spacer(Modifier.height(20.dp))

        CartaoRegistrar(onRegistrar)
        Spacer(Modifier.height(16.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Atalho("Mapa", "Ocorrências perto de você", Icons.Outlined.Map, onVerMapa, Modifier.weight(1f))
            Atalho("Solicitações", "Acompanhe seus protocolos", Icons.AutoMirrored.Outlined.ListAlt, onVerSolicitacoes, Modifier.weight(1f))
        }
        Spacer(Modifier.height(24.dp))

        Text("Como funciona", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Texto)
        Spacer(Modifier.height(12.dp))
        ComoFunciona()
    }
}

/** Cartão verde com a ação principal do app. */
@Composable
private fun CartaoRegistrar(onRegistrar: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Brush.linearGradient(listOf(Verde, Azul)))
            .padding(20.dp),
    ) {
        Text("Viu um problema na cidade?", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Branco)
        Text(
            "Tire uma foto, marque o local e acompanhe a solução pela prefeitura.",
            fontSize = 14.sp,
            color = Branco.copy(alpha = 0.9f),
            modifier = Modifier.padding(top = 6.dp),
        )
        Spacer(Modifier.height(16.dp))
        Button(
            onClick = onRegistrar,
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Branco, contentColor = Verde),
            modifier = Modifier.height(48.dp),
        ) {
            Icon(Icons.Outlined.PhotoCamera, contentDescription = null, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
            Text("Registrar problema", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun Atalho(titulo: String, subtitulo: String, icone: ImageVector, onClick: () -> Unit, modifier: Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Branco)
            .border(1.dp, Borda, RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .padding(16.dp),
    ) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) {
            Icon(icone, contentDescription = null, tint = Verde)
        }
        Spacer(Modifier.height(10.dp))
        Text(titulo, fontWeight = FontWeight.Bold, color = Texto)
        Text(subtitulo, fontSize = 12.sp, color = TextoSuave)
    }
}

/** Fluxo do slide "Como funciona": registrar → protocolo → acompanhar → avaliar. */
@Composable
private fun ComoFunciona() {
    val passos = listOf(
        Triple(Icons.Outlined.PhotoCamera, "Registre o problema", "Foto, categoria e localização pelo GPS."),
        Triple(Icons.AutoMirrored.Outlined.ReceiptLong, "Receba o protocolo", "Ex.: SOS-2026-00042, para acompanhar."),
        Triple(Icons.Outlined.TrackChanges, "Acompanhe o status", "Recebido → Em análise → Em atendimento → Resolvido."),
        Triple(Icons.Outlined.CheckCircle, "Avalie a solução", "Diga se o problema foi mesmo resolvido."),
    )
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(Branco)
            .border(1.dp, Borda, RoundedCornerShape(20.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        passos.forEachIndexed { i, (icone, titulo, texto) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(VerdeClaro),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(icone, contentDescription = null, tint = Verde, modifier = Modifier.size(20.dp))
                }
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("${i + 1}. $titulo", fontWeight = FontWeight.SemiBold, color = Texto)
                    Text(texto, fontSize = 13.sp, color = TextoSuave)
                }
            }
        }
    }
}

@Preview(showBackground = true, heightDp = 800)
@Composable
private fun InicioPreview() {
    SosManausTheme {
        InicioScreen(Usuario("1", "Maria Silva", "maria@email.com", Perfil.CIDADAO), {}, {}, {})
    }
}
