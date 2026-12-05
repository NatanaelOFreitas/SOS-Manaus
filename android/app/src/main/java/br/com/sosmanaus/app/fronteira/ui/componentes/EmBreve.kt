package br.com.sosmanaus.app.fronteira.ui.componentes

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro

/** FRONTEIRA provisória: ocupa a aba de um caso de uso que entra numa próxima etapa do projeto. */
@Composable
fun EmBreveScreen(titulo: String, descricao: String, icone: ImageVector, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            modifier = Modifier
                .size(88.dp)
                .clip(CircleShape)
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) {
            Icon(icone, contentDescription = null, tint = Verde, modifier = Modifier.size(44.dp))
        }
        Spacer(Modifier.height(20.dp))
        Text(titulo, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Texto, textAlign = TextAlign.Center)
        Spacer(Modifier.height(8.dp))
        Text(descricao, fontSize = 15.sp, color = TextoSuave, textAlign = TextAlign.Center)
        Spacer(Modifier.height(16.dp))
        Text("Disponível na próxima etapa do projeto.", fontSize = 13.sp, color = Verde, fontWeight = FontWeight.SemiBold)
    }
}
