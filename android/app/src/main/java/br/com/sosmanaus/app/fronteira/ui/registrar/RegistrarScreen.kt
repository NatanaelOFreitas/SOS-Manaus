package br.com.sosmanaus.app.fronteira.ui.registrar

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.RegistrarControle
import br.com.sosmanaus.app.controle.RegistrarUiState
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.fronteira.mapa.MapaOsm
import br.com.sosmanaus.app.fronteira.mapa.MarcadorMapa
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.CampoTexto
import br.com.sosmanaus.app.fronteira.ui.componentes.TituloTela
import br.com.sosmanaus.app.fronteira.ui.componentes.icone
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Erro
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro
import java.io.File

/**
 * FRONTEIRA F-OCORRÊNCIA com o ator Cidadão: "Registrar problema" (UC08 / SD08 / VCP08).
 *
 * Uma única tela, como pede o protótipo: foto (câmera ou galeria), categoria,
 * descrição e localização detectada pelo GPS, com um mapa pequeno para ajustar o ponto.
 * 1: inserirRegistroOcorrencia(foto, local, categoria, descricao) → RegistrarControle → C-OCORRÊNCIA.
 */
@Composable
fun RegistrarScreen(
    controle: RegistrarControle,
    onRegistrada: (idOcorrencia: String) -> Unit,
    onAcompanharProtocolo: (protocolo: String) -> Unit,
) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val context = LocalContext.current

    // ----- Câmera: grava num arquivo privado entregue pelo FileProvider
    val arquivoCaptura = remember { File(context.cacheDir, "fotos").apply { mkdirs() }.resolve("captura.jpg") }
    val uriCaptura: Uri = remember { FileProvider.getUriForFile(context, "${context.packageName}.arquivos", arquivoCaptura) }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        if (ok) controle.aoEscolherFoto(uriCaptura.toString())
    }
    val galeria = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) controle.aoEscolherFoto(uri.toString())
    }

    // ----- GPS: pede a permissão na primeira vez
    val permissoes = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
    val pedirPermissao = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { respostas ->
        if (respostas.values.any { it }) controle.usarMinhaLocalizacao() else controle.semPermissaoDeLocalizacao()
    }
    val buscarLocalizacao = {
        val concedida = permissoes.any { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }
        if (concedida) controle.usarMinhaLocalizacao() else pedirPermissao.launch(permissoes)
    }
    LaunchedEffect(Unit) {
        if (controle.ui.value.local == null) buscarLocalizacao()
    }

    // ----- Registro feito: abre "Ocorrência enviada"
    LaunchedEffect(ui.registrada) {
        ui.registrada?.let {
            controle.registroExibido()
            onRegistrada(it.id)
        }
    }

    // ----- Duplicada acompanhada (SD10): abre o acompanhamento da ocorrência existente
    LaunchedEffect(ui.abrirProtocolo) {
        ui.abrirProtocolo?.let {
            controle.protocoloAberto()
            onAcompanharProtocolo(it)
        }
    }

    RegistrarConteudo(
        ui = ui,
        onTirarFoto = {
            try {
                camera.launch(uriCaptura)
            } catch (e: ActivityNotFoundException) {
                galeria.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            }
        },
        onGaleria = { galeria.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
        onRemoverFoto = controle::removerFoto,
        onCategoria = controle::aoEscolherCategoria,
        onDescricao = controle::aoAlterarDescricao,
        onUsarMinhaLocalizacao = buscarLocalizacao,
        onAjustarPonto = controle::aoAjustarPonto,
        onEnviar = controle::enviar,
    )

    ui.duplicada?.let { aviso ->
        // SD08 1.1.1.2.1.1 mensagemOcorrenciaDuplicada()
        AlertDialog(
            onDismissRequest = controle::fecharAvisoDuplicada,
            title = { Text("Problema já registrado") },
            text = {
                Column {
                    Text(aviso.mensagem)
                    if (aviso.protocoloExistente != null) {
                        Spacer(Modifier.height(8.dp))
                        Text("Protocolo: #${aviso.protocoloExistente}", fontWeight = FontWeight.Bold, color = Azul)
                    }
                }
            },
            confirmButton = {
                if (aviso.protocoloExistente != null) {
                    // SD08 → SD10: acompanhar a ocorrência existente em vez de duplicar
                    TextButton(onClick = controle::acompanharDuplicada, enabled = !ui.acompanhandoDuplicada) {
                        Text("Acompanhar este problema", color = Verde, fontWeight = FontWeight.Bold)
                    }
                } else {
                    TextButton(onClick = controle::fecharAvisoDuplicada) { Text("Entendi", color = Verde) }
                }
            },
            dismissButton = {
                if (aviso.protocoloExistente != null) {
                    TextButton(onClick = controle::fecharAvisoDuplicada) { Text("Agora não", color = TextoSuave) }
                }
            },
            containerColor = Branco,
        )
    }
}

@Composable
private fun RegistrarConteudo(
    ui: RegistrarUiState,
    onTirarFoto: () -> Unit,
    onGaleria: () -> Unit,
    onRemoverFoto: () -> Unit,
    onCategoria: (Categoria) -> Unit,
    onDescricao: (String) -> Unit,
    onUsarMinhaLocalizacao: () -> Unit,
    onAjustarPonto: (Double, Double) -> Unit,
    onEnviar: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Fundo)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
    ) {
        TituloTela("Registrar problema", "Tire uma foto, escolha a categoria e confirme o local.")
        Spacer(Modifier.height(20.dp))

        if (ui.erroGeral != null) {
            AlertaErro(ui.erroGeral)
            Spacer(Modifier.height(16.dp))
        }

        Secao("Foto")
        SecaoFoto(ui, onTirarFoto, onGaleria, onRemoverFoto)
        MensagemErro(ui.erros.foto)
        Spacer(Modifier.height(20.dp))

        Secao("Categoria")
        GradeCategorias(ui.categoria, onCategoria)
        MensagemErro(ui.erros.categoria)
        Spacer(Modifier.height(20.dp))

        CampoTexto(
            rotulo = "Descrição",
            valor = ui.descricao,
            onValorChange = onDescricao,
            placeholder = "Ex.: Buraco grande na faixa da direita, perto do ponto de ônibus.",
            icone = Icons.Outlined.Description,
            erro = ui.erros.descricao,
            habilitado = !ui.enviando,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Default),
            singleLine = false,
            minLines = 3,
        )
        Text(
            "${ui.descricao.length}/${NovaOcorrencia.DESCRICAO_MAXIMA}",
            fontSize = 12.sp,
            color = TextoSuave,
            modifier = Modifier.align(Alignment.End),
        )
        Spacer(Modifier.height(12.dp))

        Secao("Localização")
        SecaoLocalizacao(ui, onUsarMinhaLocalizacao, onAjustarPonto)
        MensagemErro(ui.erros.local)
        Spacer(Modifier.height(24.dp))

        BotaoPrincipal(
            texto = "Enviar ocorrência",
            icone = Icons.AutoMirrored.Outlined.Send,
            carregando = ui.enviando,
            habilitado = !ui.preparandoFoto,
            onClick = onEnviar,
        )
    }
}

@Composable
private fun Secao(titulo: String) {
    Text(titulo, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Texto)
    Spacer(Modifier.height(8.dp))
}

@Composable
private fun MensagemErro(mensagem: String?) {
    if (mensagem != null) {
        Text(mensagem, color = Erro, fontSize = 12.sp, modifier = Modifier.padding(top = 6.dp, start = 4.dp))
    }
}

/** "Adicionar ou tirar foto". */
@Composable
private fun SecaoFoto(ui: RegistrarUiState, onTirarFoto: () -> Unit, onGaleria: () -> Unit, onRemover: () -> Unit) {
    val foto = ui.foto
    val imagem = remember(foto) { foto?.let { BitmapFactory.decodeByteArray(it.bytes, 0, it.bytes.size)?.asImageBitmap() } }

    when {
        ui.preparandoFoto -> Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(200.dp)
                .clip(RoundedCornerShape(20.dp))
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) { CircularProgressIndicator(color = Verde) }

        imagem != null -> Box {
            Image(
                bitmap = imagem,
                contentDescription = "Foto do problema",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(220.dp)
                    .clip(RoundedCornerShape(20.dp)),
            )
            IconButton(
                onClick = onRemover,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp),
                colors = IconButtonDefaults.iconButtonColors(containerColor = Branco.copy(alpha = 0.9f)),
            ) { Icon(Icons.Outlined.Close, contentDescription = "Remover foto", tint = Texto) }
        }

        else -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            BotaoFoto("Tirar foto", Icons.Outlined.PhotoCamera, onTirarFoto, Modifier.weight(1f))
            BotaoFoto("Galeria", Icons.Outlined.PhotoLibrary, onGaleria, Modifier.weight(1f))
        }
    }
}

@Composable
private fun BotaoFoto(texto: String, icone: ImageVector, onClick: () -> Unit, modifier: Modifier) {
    Column(
        modifier = modifier
            .height(120.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(Branco)
            .border(1.5.dp, Verde.copy(alpha = 0.4f), RoundedCornerShape(20.dp))
            .clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(VerdeClaro),
            contentAlignment = Alignment.Center,
        ) { Icon(icone, contentDescription = null, tint = Verde) }
        Spacer(Modifier.height(8.dp))
        Text(texto, fontWeight = FontWeight.SemiBold, color = Verde)
    }
}

/** "Selecionar categoria": as 7 categorias do protótipo, em duas colunas. */
@Composable
private fun GradeCategorias(selecionada: Categoria?, onCategoria: (Categoria) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Categoria.entries.chunked(2).forEach { linha ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                linha.forEach { categoria ->
                    val marcada = categoria == selecionada
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (marcada) Verde else Branco)
                            .border(1.dp, if (marcada) Verde else Borda, RoundedCornerShape(14.dp))
                            .clickable { onCategoria(categoria) }
                            .padding(horizontal = 12.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(categoria.icone, contentDescription = null, tint = if (marcada) Branco else Verde, modifier = Modifier.size(20.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            categoria.rotulo,
                            color = if (marcada) Branco else Texto,
                            fontWeight = if (marcada) FontWeight.Bold else FontWeight.Medium,
                            fontSize = 14.sp,
                            maxLines = 1,
                        )
                    }
                }
                if (linha.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}

/** "Localização detectada pelo GPS" + "pequeno mapa permitindo ajustar o ponto". */
@Composable
private fun SecaoLocalizacao(ui: RegistrarUiState, onUsarMinhaLocalizacao: () -> Unit, onAjustarPonto: (Double, Double) -> Unit) {
    val local = ui.local
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(Branco)
            .border(1.dp, Borda, RoundedCornerShape(20.dp)),
    ) {
        Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Outlined.Place, contentDescription = null, tint = Verde)
            Spacer(Modifier.width(8.dp))
            Text(
                when {
                    ui.buscandoLocal -> "Buscando sua localização..."
                    local != null -> local.descricao
                    ui.semGps -> "Não conseguimos usar o GPS. Toque no mapa para marcar o local."
                    else -> "Localização ainda não definida."
                },
                fontSize = 14.sp,
                color = if (local != null) Texto else TextoSuave,
                modifier = Modifier.weight(1f),
            )
            if (ui.buscandoLocal) CircularProgressIndicator(color = Verde, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
        }
        MapaOsm(
            centro = local ?: Local.CENTRO_DE_MANAUS,
            zoom = if (local != null) 17.0 else 13.0,
            marcadores = local?.let { listOf(MarcadorMapa("ponto", it.latitude, it.longitude, "Local do problema", Verde)) }.orEmpty(),
            aoTocar = onAjustarPonto,
            modifier = Modifier
                .fillMaxWidth()
                .height(200.dp),
        )
        Row(Modifier.padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Toque no mapa para ajustar o ponto.", fontSize = 12.sp, color = TextoSuave, modifier = Modifier.weight(1f).padding(start = 6.dp))
            OutlinedButton(
                onClick = onUsarMinhaLocalizacao,
                enabled = !ui.buscandoLocal,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, Verde.copy(alpha = 0.5f)),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = Verde),
            ) {
                Icon(Icons.Outlined.MyLocation, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Usar GPS", fontSize = 13.sp)
            }
        }
    }
}
