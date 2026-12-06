package br.com.sosmanaus.app.fronteira.ui.componentes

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Construction
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Lightbulb
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Water
import androidx.compose.material.icons.outlined.WaterDrop
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import br.com.sosmanaus.app.fronteira.api.urlDaFoto
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Erro
import br.com.sosmanaus.app.fronteira.ui.tema.ErroFundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro
import coil.compose.SubcomposeAsyncImage

/*
 * FRONTEIRA: como cada atributo de E-OCORRÊNCIA aparece na tela.
 * Ícones das categorias do protótipo e cores dos estados do Diagrama de Estados.
 */

val Categoria.icone: ImageVector
    get() = when (this) {
        Categoria.BURACO -> Icons.Outlined.Construction
        Categoria.ILUMINACAO -> Icons.Outlined.Lightbulb
        Categoria.LIXO -> Icons.Outlined.Delete
        Categoria.ALAGAMENTO -> Icons.Outlined.Water
        Categoria.AGUA_ESGOTO -> Icons.Outlined.WaterDrop
        Categoria.SEGURANCA -> Icons.Outlined.Shield
        Categoria.OUTROS -> Icons.Outlined.MoreHoriz
    }

/** Cor do texto/ícone de cada status (diferenciação visual pedida no Design Sprint). */
val StatusOcorrencia.cor: Color
    get() = when (this) {
        StatusOcorrencia.RC -> Azul
        StatusOcorrencia.EA -> Color(0xFFB26A00)
        StatusOcorrencia.ED -> Color(0xFF5B4BB7)
        StatusOcorrencia.RS -> Verde
        StatusOcorrencia.RU -> Erro
    }

val StatusOcorrencia.corFundo: Color
    get() = when (this) {
        StatusOcorrencia.RC -> Color(0xFFE3F0FA)
        StatusOcorrencia.EA -> Color(0xFFFFF3DC)
        StatusOcorrencia.ED -> Color(0xFFECE9FB)
        StatusOcorrencia.RS -> VerdeClaro
        StatusOcorrencia.RU -> ErroFundo
    }

/** Selo colorido com o status ("Em análise", "Resolvido"...). */
@Composable
fun StatusSelo(status: StatusOcorrencia, modifier: Modifier = Modifier) {
    Text(
        status.rotulo,
        color = status.cor,
        fontSize = 12.sp,
        fontWeight = FontWeight.Bold,
        maxLines = 1,
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(status.corFundo)
            .padding(horizontal = 10.dp, vertical = 4.dp),
    )
}

/** Foto da ocorrência servida pela API (/fotos/...). */
@Composable
fun FotoDaApi(caminho: String, modifier: Modifier = Modifier, descricao: String? = null) {
    SubcomposeAsyncImage(
        model = urlDaFoto(caminho),
        contentDescription = descricao,
        contentScale = ContentScale.Crop,
        modifier = modifier.background(VerdeClaro),
        error = {
            Box(Modifier.fillMaxSize().background(VerdeClaro), contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.Image, contentDescription = null, tint = Verde)
            }
        },
    )
}

/** Ícone da categoria num quadradinho verde-claro. */
@Composable
fun IconeCategoria(categoria: Categoria, tamanho: Int = 36) {
    Box(
        modifier = Modifier
            .size(tamanho.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(VerdeClaro),
        contentAlignment = Alignment.Center,
    ) {
        Icon(categoria.icone, contentDescription = null, tint = Verde, modifier = Modifier.size((tamanho * 0.55f).dp))
    }
}

/**
 * Cartão de "Minhas solicitações" do protótipo:
 * foto, categoria, protocolo, data, localização e status.
 */
@Composable
fun CartaoOcorrencia(ocorrencia: Ocorrencia, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(Branco)
            .border(1.dp, Borda, RoundedCornerShape(20.dp))
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FotoDaApi(
            ocorrencia.foto,
            Modifier
                .size(76.dp)
                .clip(RoundedCornerShape(14.dp)),
        )
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(ocorrencia.categoria.icone, contentDescription = null, tint = Verde, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    ocorrencia.categoria.rotulo,
                    fontWeight = FontWeight.Bold,
                    color = Texto,
                    maxLines = 1,
                    modifier = Modifier.weight(1f),
                )
                StatusSelo(ocorrencia.status)
            }
            Text("#${ocorrencia.protocolo}", fontSize = 13.sp, color = Azul, fontWeight = FontWeight.SemiBold)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Place, contentDescription = null, tint = TextoSuave, modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(2.dp))
                Text(
                    "${ocorrencia.dataRegistro} · ${ocorrencia.local.bairro ?: ocorrencia.local.descricao}",
                    fontSize = 12.sp,
                    color = TextoSuave,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/** Título de tela com botão de voltar (telas abertas por cima das abas). */
@Composable
fun CabecalhoComVoltar(titulo: String, onVoltar: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 8.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(onClick = onVoltar) {
            Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Voltar", tint = Texto)
        }
        Text(titulo, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Texto)
    }
}

/** Título grande das telas das abas. */
@Composable
fun TituloTela(titulo: String, subtitulo: String? = null) {
    Column {
        Text(titulo, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Texto)
        if (subtitulo != null) {
            Spacer(Modifier.height(4.dp))
            Text(subtitulo, fontSize = 14.sp, color = TextoSuave)
        }
    }
}
