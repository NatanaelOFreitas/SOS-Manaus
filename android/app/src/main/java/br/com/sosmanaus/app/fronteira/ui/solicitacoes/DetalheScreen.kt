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
import androidx.compose.material.icons.outlined.Place
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import br.com.sosmanaus.app.controle.DetalheControle
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.EtapaLinhaDoTempo
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import br.com.sosmanaus.app.fronteira.mapa.MapaOsm
import br.com.sosmanaus.app.fronteira.mapa.MarcadorMapa
import br.com.sosmanaus.app.fronteira.ui.componentes.AlertaErro
import br.com.sosmanaus.app.fronteira.ui.componentes.CabecalhoComVoltar
import br.com.sosmanaus.app.fronteira.ui.componentes.FotoDaApi
import br.com.sosmanaus.app.fronteira.ui.componentes.IconeCategoria
import br.com.sosmanaus.app.fronteira.ui.componentes.StatusSelo
import br.com.sosmanaus.app.fronteira.ui.componentes.cor
import br.com.sosmanaus.app.fronteira.ui.tema.Azul
import br.com.sosmanaus.app.fronteira.ui.tema.Borda
import br.com.sosmanaus.app.fronteira.ui.tema.Branco
import br.com.sosmanaus.app.fronteira.ui.tema.Fundo
import br.com.sosmanaus.app.fronteira.ui.tema.Texto
import br.com.sosmanaus.app.fronteira.ui.tema.TextoSuave
import br.com.sosmanaus.app.fronteira.ui.tema.Verde

/**
 * FRONTEIRA F-OCORRÊNCIA com o ator Cidadão: "Detalhes da ocorrência" (UC09 / SD09 / VCP09).
 * Foto, descrição, categoria, localização, protocolo e a linha do tempo
 * Recebido ↓ Em análise ↓ Em atendimento ↓ Resolvido (1.1.2 mostrarStatus).
 */
@Composable
fun DetalheScreen(controle: DetalheControle, onVoltar: () -> Unit) {
    val ui by controle.ui.collectAsStateWithLifecycle()
    val ocorrencia = ui.ocorrencia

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

            ocorrencia == null -> Column(Modifier.padding(20.dp)) {
                AlertaErro(ui.erro ?: "Ocorrência não encontrada.")
                TextButton(onClick = controle::atualizar) { Text("Tentar de novo", color = Verde) }
            }

            else -> ConteudoDetalhe(ocorrencia, ui.acompanhamento, ui.carregando, ui.erro, controle::atualizar)
        }
    }
}

@Composable
private fun ConteudoDetalhe(
    ocorrencia: Ocorrencia,
    acompanhamento: Acompanhamento?,
    carregando: Boolean,
    erro: String?,
    onTentarDeNovo: () -> Unit,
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
    }
}

@Composable
private fun Cartao(titulo: String, conteudo: @Composable () -> Unit) {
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
