package br.com.sosmanaus.app.fronteira.ui.solicitacoes

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material.icons.outlined.ThumbDown
import androidx.compose.material.icons.outlined.ThumbUp
import androidx.compose.foundation.clickable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.DetalheControle
import br.com.sosmanaus.app.controle.DetalheUiState
import br.com.sosmanaus.app.entidade.NovaAvaliacao
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.EtapaLinhaDoTempo
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import br.com.sosmanaus.app.fronteira.mapa.MapaOsm
import br.com.sosmanaus.app.fronteira.mapa.MarcadorMapa
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.BotaoPrincipal
import br.com.sosmanaus.app.fronteira.ui.componentes.CampoTexto
import br.com.sosmanaus.app.fronteira.ui.componentes.CabecalhoComVoltar
import br.com.sosmanaus.app.fronteira.ui.componentes.FotoDaApi
import br.com.sosmanaus.app.fronteira.ui.componentes.IconeCategoria
import br.com.sosmanaus.app.fronteira.ui.componentes.StatusSelo
import br.com.sosmanaus.app.fronteira.ui.componentes.cor
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Erro
import br.com.sosmanaus.app.fronteira.ui.tema.ErroFundo
import br.com.sosmanaus.app.fronteira.ui.tema.VerdeClaro
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde

/**
 * FRONTEIRA F-OCORRÊNCIA com o ator Cidadão: "Detalhes da ocorrência" (UC09 / SD09 / VCP09).
 * Foto, descrição, categoria, localização, protocolo e a linha do tempo
 * Recebido ↓ Em análise ↓ Em atendimento ↓ Resolvido (1.1.2 mostrarStatus).
 *
 * Quando a ocorrência está Resolvida, mostra "O problema foi realmente resolvido?"
 * (F-CIDADÃO, UC06 / SD06). Ocorrência de outro cidadão que ele acompanha (SD10):
 * só o protocolo, o status e a linha do tempo.
 */
@Composable
fun DetalheScreen(controle: DetalheControle, onVoltar: () -> Unit, onAviso: (String) -> Unit = {}) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val ocorrencia = ui.ocorrencia

    LaunchedEffect(ui.avaliacaoEnviada) {
        if (ui.avaliacaoEnviada) {
            onAviso("Obrigado pela avaliação!")
            controle.agradecimentoExibido()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Fundo),
    ) {
        CabecalhoComVoltar("Detalhes da ocorrência", onVoltar)

        when {
            ocorrencia == null && ui.carregando -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = Verde)
            }

            ocorrencia == null && ui.deOutroCidadao -> AcompanhamentoDeOutro(ui)

            ocorrencia == null -> Column(Modifier.padding(20.dp)) {
                AlertaErro(ui.erro ?: "Ocorrência não encontrada.")
                TextButton(onClick = controle::atualizar) { Text("Tentar de novo", color = Verde) }
            }

            else -> {
                val atual = checkNotNull(ocorrencia)
                ConteudoDetalhe(
                    ocorrencia = atual,
                    acompanhamento = ui.acompanhamento,
                    carregando = ui.carregando,
                    erro = ui.erro,
                    onTentarDeNovo = controle::atualizar,
                    avaliacao = { SecaoAvaliacao(atual, ui, controle) },
                )
            }
        }
    }
}

/** SD10: ocorrência registrada por outro cidadão, acompanhada pelo protocolo. */
@Composable
private fun AcompanhamentoDeOutro(ui: DetalheUiState) {
    val acompanhamento = ui.acompanhamento ?: return
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(start = 20.dp, end = 20.dp, bottom = 24.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Protocolo", fontSize = 13.sp, color = TextoSuave)
                Text("#${acompanhamento.protocolo}", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Azul)
            }
            StatusSelo(acompanhamento.status)
        }
        Spacer(Modifier.height(12.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(VerdeClaro)
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Outlined.Info, contentDescription = null, tint = Verde, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text(
                "Você acompanha esta ocorrência, registrada por outro cidadão, e recebe as atualizações dela.",
                fontSize = 13.sp,
                color = Texto,
            )
        }
        Spacer(Modifier.height(12.dp))
        Cartao("Acompanhamento") { LinhaDoTempo(acompanhamento.linhaDoTempo()) }
    }
}

/** UC06 / SD06: "O problema foi realmente resolvido?" ou a avaliação já feita. */
@Composable
private fun SecaoAvaliacao(ocorrencia: Ocorrencia, ui: DetalheUiState, controle: DetalheControle) {
    val feita = ocorrencia.avaliacao
    when {
        feita != null -> Cartao("Sua avaliação") {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    if (feita.satisfacao) Icons.Outlined.ThumbUp else Icons.Outlined.ThumbDown,
                    contentDescription = null,
                    tint = if (feita.satisfacao) Verde else Erro,
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    if (feita.satisfacao) "Você confirmou que o problema foi resolvido." else "Você informou que o problema não foi resolvido.",
                    color = Texto,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            feita.comentario?.let {
                Spacer(Modifier.height(6.dp))
                Text("“$it”", color = TextoSuave, fontSize = 14.sp)
            }
        }

        ocorrencia.podeSerAvaliada -> Cartao("Avaliação da resolução") {
            Text("O problema foi realmente resolvido?", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = Texto)
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OpcaoResposta(
                    "Sim, foi resolvido",
                    Icons.Outlined.ThumbUp,
                    marcada = ui.avaliacao.satisfacao == true,
                    corMarcada = Verde,
                    fundoMarcado = VerdeClaro,
                    onClick = { controle.aoResponderResolvido(true) },
                    modifier = Modifier.weight(1f),
                )
                OpcaoResposta(
                    "Não foi resolvido",
                    Icons.Outlined.ThumbDown,
                    marcada = ui.avaliacao.satisfacao == false,
                    corMarcada = Erro,
                    fundoMarcado = ErroFundo,
                    onClick = { controle.aoResponderResolvido(false) },
                    modifier = Modifier.weight(1f),
                )
            }
            Spacer(Modifier.height(14.dp))
            CampoTexto(
                rotulo = "Comentário (opcional)",
                valor = ui.avaliacao.comentario,
                onValorChange = controle::aoAlterarComentario,
                placeholder = "Conte como ficou o local.",
                icone = Icons.Outlined.ChatBubbleOutline,
                erro = null,
                habilitado = !ui.enviandoAvaliacao,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Default),
                singleLine = false,
                minLines = 2,
            )
            Text(
                "${ui.avaliacao.comentario.length}/${NovaAvaliacao.COMENTARIO_MAXIMO}",
                fontSize = 12.sp,
                color = TextoSuave,
                modifier = Modifier.align(Alignment.End),
            )
            ui.erroAvaliacao?.let {
                Text(it, color = Erro, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
            }
            Spacer(Modifier.height(10.dp))
            BotaoPrincipal(texto = "Enviar avaliação", carregando = ui.enviandoAvaliacao, onClick = controle::enviarAvaliacao)
        }
    }
}

@Composable
private fun OpcaoResposta(
    texto: String,
    icone: ImageVector,
    marcada: Boolean,
    corMarcada: androidx.compose.ui.graphics.Color,
    fundoMarcado: androidx.compose.ui.graphics.Color,
    onClick: () -> Unit,
    modifier: Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(if (marcada) fundoMarcado else Branco)
            .border(if (marcada) 2.dp else 1.dp, if (marcada) corMarcada else Borda, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(vertical = 14.dp, horizontal = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(icone, contentDescription = null, tint = if (marcada) corMarcada else TextoSuave)
        Spacer(Modifier.height(6.dp))
        Text(texto, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = if (marcada) corMarcada else Texto)
    }
}

@Composable
private fun ConteudoDetalhe(
    ocorrencia: Ocorrencia,
    acompanhamento: Acompanhamento?,
    carregando: Boolean,
    erro: String?,
    onTentarDeNovo: () -> Unit,
    avaliacao: @Composable () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(start = 20.dp, end = 20.dp, bottom = 24.dp),
    ) {
        FotoDaApi(
            ocorrencia.foto,
            Modifier
                .fillMaxWidth()
                .height(220.dp)
                .clip(RoundedCornerShape(24.dp)),
            descricao = "Foto do problema",
        )
        Spacer(Modifier.height(16.dp))

        Row(verticalAlignment = Alignment.CenterVertically) {
            IconeCategoria(ocorrencia.categoria, 40)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(ocorrencia.categoria.rotulo, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = Texto)
                Text("#${ocorrencia.protocolo}", color = Azul, fontWeight = FontWeight.SemiBold)
            }
            StatusSelo(acompanhamento?.status ?: ocorrencia.status)
        }
        Spacer(Modifier.height(16.dp))

        Cartao("Descrição") { Text(ocorrencia.descricao, color = Texto) }
        Spacer(Modifier.height(12.dp))

        Cartao("Localização") {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.Place, contentDescription = null, tint = Verde, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(ocorrencia.local.descricao, color = Texto)
            }
            Spacer(Modifier.height(10.dp))
            MapaOsm(
                centro = ocorrencia.local,
                zoom = 16.0,
                interativo = false,
                marcadores = listOf(
                    MarcadorMapa(ocorrencia.id, ocorrencia.local.latitude, ocorrencia.local.longitude, ocorrencia.protocolo, ocorrencia.status.cor),
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(160.dp)
                    .clip(RoundedCornerShape(14.dp)),
            )
            Spacer(Modifier.height(8.dp))
            Text("Registrada em ${Ocorrencia.formatarDataHora(ocorrencia.criadoEm)}", fontSize = 12.sp, color = TextoSuave)
        }
        Spacer(Modifier.height(12.dp))

        Cartao("Acompanhamento") {
            when {
                acompanhamento != null -> LinhaDoTempo(acompanhamento.linhaDoTempo())
                carregando -> CircularProgressIndicator(color = Verde, modifier = Modifier.size(24.dp))
                else -> {
                    Text(erro ?: "Não foi possível carregar o acompanhamento.", color = TextoSuave)
                    TextButton(onClick = onTentarDeNovo) { Text("Tentar de novo", color = Verde) }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        avaliacao()
    }
}

@Composable
private fun Cartao(titulo: String, conteudo: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(Branco)
            .border(1.dp, Borda, RoundedCornerShape(20.dp))
            .padding(16.dp),
    ) {
        Text(titulo, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = TextoSuave)
        Spacer(Modifier.height(8.dp))
        conteudo()
    }
}

/** Linha do tempo vertical do protótipo: etapas concluídas preenchidas, a atual em destaque. */
@Composable
private fun LinhaDoTempo(etapas: List<EtapaLinhaDoTempo>) {
    Column {
        etapas.forEachIndexed { indice, etapa ->
            val cor = if (etapa.concluida) etapa.status.cor else Borda
            Row {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(if (etapa.concluida) cor else Branco)
                            .border(2.dp, cor, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (etapa.concluida) {
                            Icon(
                                if (etapa.status == StatusOcorrencia.RU) Icons.Outlined.Close else Icons.Outlined.Check,
                                contentDescription = null,
                                tint = Branco,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    }
                    if (indice < etapas.lastIndex) {
                        val proximaConcluida = etapas[indice + 1].concluida
                        Box(
                            Modifier
                                .width(2.dp)
                                .height(30.dp)
                                .background(if (proximaConcluida) etapas[indice + 1].status.cor else Borda),
                        )
                    }
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.padding(top = 3.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        etapa.status.rotulo,
                        fontWeight = if (etapa.atual) FontWeight.ExtraBold else FontWeight.SemiBold,
                        color = if (etapa.concluida) Texto else TextoSuave,
                    )
                    Text(
                        etapa.data?.let { Ocorrencia.formatarDataHora(it) } ?: "Aguardando",
                        fontSize = 12.sp,
                        color = TextoSuave,
                    )
                }
            }
        }
    }
}
