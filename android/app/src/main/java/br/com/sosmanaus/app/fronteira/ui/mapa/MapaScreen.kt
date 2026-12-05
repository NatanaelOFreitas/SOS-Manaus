package br.com.sosmanaus.app.fronteira.ui.mapa

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.TrackChanges
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.MapaTelaControle
import br.com.sosmanaus.app.controle.MapaUiState
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.MarcadorOcorrencia
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import br.com.sosmanaus.app.fronteira.mapa.MapaOsm
import br.com.sosmanaus.app.fronteira.mapa.MarcadorMapa
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.IconeCategoria
import br.com.sosmanaus.app.fronteira.ui.componentes.StatusSelo
import br.com.sosmanaus.app.fronteira.ui.componentes.cor
import br.com.sosmanaus.app.fronteira.ui.componentes.icone
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Erro
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde

/** Converte os marcadores do SD11 nos alfinetes coloridos pelo status. */
fun List<MarcadorOcorrencia>.paraAlfinetes(): List<MarcadorMapa> =
    map { MarcadorMapa(it.id, it.latitude, it.longitude, "${it.categoria.rotulo} · #${it.protocolo}", it.status.cor) }

/**
 * FRONTEIRA F-MAPA com o ator Usuário do app: "Ver mapa das ocorrências" (UC11 / SD11 / VCP11).
 *
 * 1: solicitarVisualizaMapa() → MapaTelaControle → C-MAPA.processaVisualizarMapa(local).
 * Cada vez que o cidadão arrasta ou dá zoom, a área visível vira o `local` da busca.
 * Tocar num alfinete abre o resumo; numa ocorrência de outra pessoa dá para
 * "Também vejo esse problema" (SD10).
 */
@Composable
fun MapaScreen(
    controle: MapaTelaControle,
    onAbrirMinha: (idOcorrencia: String) -> Unit,
    onAbrirAcompanhamento: (protocolo: String) -> Unit,
    onAviso: (String) -> Unit,
) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val context = LocalContext.current

    val permissoes = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
    val temPermissao = { permissoes.any { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED } }
    val pedirPermissao = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { respostas ->
        if (respostas.values.any { it }) controle.centralizarNoGps() else onAviso("Sem permissão de localização: o mapa fica no centro de Manaus.")
    }
    // Abre na posição do cidadão se a localização já foi permitida (no Registrar, por exemplo)
    LaunchedEffect(Unit) { if (temPermissao()) controle.centralizarNoGps() }

    LaunchedEffect(ui.aviso) {
        ui.aviso?.let {
            onAviso(it)
            controle.avisoExibido()
        }
    }

    Box(Modifier.fillMaxSize()) {
        MapaOsm(
            centro = ui.foco,
            zoom = ui.zoom,
            marcadores = ui.marcadores.paraAlfinetes(),
            aoTocarMarcador = controle::aoSelecionar,
            aoMover = controle::aoMoverMapa,
            modifier = Modifier.fillMaxSize(),
        )

        Column(Modifier.fillMaxWidth().padding(top = 12.dp)) {
            FiltroCategorias(ui.categoria, controle::aoFiltrar)
            Spacer(Modifier.height(8.dp))
            ResumoBusca(ui)
        }

        Legenda(Modifier.align(Alignment.BottomStart).padding(12.dp))

        FloatingActionButton(
            onClick = { if (temPermissao()) controle.centralizarNoGps() else pedirPermissao.launch(permissoes) },
            containerColor = Branco,
            contentColor = Verde,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(16.dp),
        ) {
            if (ui.buscandoGps) CircularProgressIndicator(color = Verde, strokeWidth = 2.dp, modifier = Modifier.size(22.dp))
            else Icon(Icons.Outlined.MyLocation, contentDescription = "Minha localização")
        }
    }

    ui.selecionado?.let { marcador ->
        ResumoOcorrencia(
            marcador = marcador,
            ehMinha = ui.selecionadoEhMeu,
            jaAcompanho = marcador.protocolo in ui.acompanhando,
            enviando = ui.enviandoAcompanhar,
            onFechar = controle::fecharSelecao,
            onVerDetalhes = {
                controle.fecharSelecao()
                onAbrirMinha(marcador.id)
            },
            onVerAcompanhamento = {
                controle.fecharSelecao()
                onAbrirAcompanhamento(marcador.protocolo)
            },
            onTambemVejo = controle::tambemVejo,
        )
    }
}

/** Filtro por categoria (RN07), em chips roláveis sobre o mapa. */
@Composable
private fun FiltroCategorias(selecionada: Categoria?, onFiltrar: (Categoria?) -> Unit) {
    LazyRow(contentPadding = PaddingValues(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        item { Chip("Todas", selecionada == null, onClick = { onFiltrar(null) }) }
        items(Categoria.entries) { categoria ->
            Chip(categoria.rotulo, selecionada == categoria, onClick = { onFiltrar(categoria) }, categoria = categoria)
        }
    }
}

@Composable
private fun Chip(texto: String, marcado: Boolean, onClick: () -> Unit, categoria: Categoria? = null) {
    Row(
        modifier = Modifier
            .shadow(4.dp, RoundedCornerShape(50))
            .clip(RoundedCornerShape(50))
            .background(if (marcado) Verde else Branco)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (categoria != null) {
            Icon(categoria.icone, contentDescription = null, tint = if (marcado) Branco else Verde, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(6.dp))
        }
        Text(texto, color = if (marcado) Branco else Texto, fontSize = 13.sp, fontWeight = if (marcado) FontWeight.Bold else FontWeight.Medium)
    }
}

@Composable
private fun ResumoBusca(ui: MapaUiState) {
    val texto = ui.erro ?: when {
        ui.carregando -> "Buscando ocorrências nesta área..."
        ui.marcadores.isEmpty() -> "Nenhuma ocorrência nesta área."
        ui.marcadores.size == 1 -> "1 ocorrência nesta área"
        else -> "${ui.marcadores.size} ocorrências nesta área"
    }
    Row(
        modifier = Modifier
            .padding(horizontal = 12.dp)
            .shadow(4.dp, RoundedCornerShape(50))
            .clip(RoundedCornerShape(50))
            .background(Branco)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (ui.carregando) {
            CircularProgressIndicator(color = Verde, strokeWidth = 2.dp, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(6.dp))
        }
        Text(texto, fontSize = 12.sp, color = if (ui.erro != null) Erro else TextoSuave)
    }
}

/** Cores dos alfinetes = cores dos status do Diagrama de Estados. */
@Composable
private fun Legenda(modifier: Modifier) {
    Column(
        modifier = modifier
            .shadow(4.dp, RoundedCornerShape(14.dp))
            .clip(RoundedCornerShape(14.dp))
            .background(Branco)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        listOf(StatusOcorrencia.RC, StatusOcorrencia.EA, StatusOcorrencia.ED, StatusOcorrencia.RS).forEach { status ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(status.cor),
                )
                Spacer(Modifier.width(6.dp))
                Text(status.rotulo, fontSize = 11.sp, color = Texto)
            }
        }
    }
}

/** Resumo da ocorrência do alfinete tocado (dados públicos de acessarMapa). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ResumoOcorrencia(
    marcador: MarcadorOcorrencia,
    ehMinha: Boolean,
    jaAcompanho: Boolean,
    enviando: Boolean,
    onFechar: () -> Unit,
    onVerDetalhes: () -> Unit,
    onVerAcompanhamento: () -> Unit,
    onTambemVejo: () -> Unit,
) {
    ModalBottomSheet(onDismissRequest = onFechar, containerColor = Branco) {
        Column(Modifier.padding(start = 20.dp, end = 20.dp, bottom = 32.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconeCategoria(marcador.categoria, 40)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(marcador.categoria.rotulo, fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Texto)
                    Text("#${marcador.protocolo}", color = Azul, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                }
                StatusSelo(marcador.status)
            }
            Spacer(Modifier.height(12.dp))
            Text(marcador.descricao, color = Texto)
            Spacer(Modifier.height(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Place, contentDescription = null, tint = TextoSuave, modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(4.dp))
                Text(
                    listOfNotNull(marcador.bairro, "registrada em ${Ocorrencia.formatarData(marcador.criadoEm)}").joinToString(" · "),
                    fontSize = 12.sp,
                    color = TextoSuave,
                )
            }
            Spacer(Modifier.height(20.dp))

            when {
                ehMinha -> BotaoPrincipal(texto = "Ver detalhes", icone = Icons.Outlined.Visibility, onClick = onVerDetalhes)
                jaAcompanho -> BotaoPrincipal(texto = "Ver acompanhamento", icone = Icons.Outlined.TrackChanges, onClick = onVerAcompanhamento)
                else -> {
                    BotaoPrincipal(texto = "Também vejo esse problema", carregando = enviando, onClick = onTambemVejo)
                    Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.Info, contentDescription = null, tint = TextoSuave, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(
                            "Você passa a receber as atualizações deste problema, sem registrar outro igual.",
                            fontSize = 12.sp,
                            color = TextoSuave,
                        )
                    }
                }
            }
        }
    }
}
