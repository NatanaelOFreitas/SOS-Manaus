package br.com.sosmanaus.app.fronteira.api

import br.com.sosmanaus.app.BuildConfig
import br.com.sosmanaus.app.controle.portas.OcorrenciaGateway
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.Avaliacao
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.entidade.RegistroStatus
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import java.time.Instant
import java.util.Base64

/**
 * FRONTEIRA com a API: implementa a porta OcorrenciaGateway (rotas de F-OCORRÊNCIA no servidor).
 * Converte entidades ↔ DTOs e erros HTTP em FalhaApi (ver chamarApi).
 */
class OcorrenciaApiGateway(private val api: SosManausApi) : OcorrenciaGateway {

    /** SD08 → POST /ocorrencias. A foto vai no JSON como data URL base64. */
    override suspend fun registrar(nova: NovaOcorrencia): Ocorrencia = chamarApi {
        val foto = requireNotNull(nova.foto)
        val local = requireNotNull(nova.local)
        val corpo = NovaOcorrenciaRequest(
            foto = "data:${foto.tipo};base64,${Base64.getEncoder().encodeToString(foto.bytes)}",
            latitude = local.latitude,
            longitude = local.longitude,
            endereco = local.endereco?.take(300),
            bairro = local.bairro?.take(120),
            categoria = requireNotNull(nova.categoria).name,
            descricao = nova.descricao,
        )
        api.registrarOcorrencia(corpo).ocorrencia.paraEntidade()
    }

    /** SD05 → GET /ocorrencias/minhas. */
    override suspend fun listarMinhas(): List<Ocorrencia> = chamarApi {
        api.minhasOcorrencias().map { it.paraEntidade() }
    }

    /** SD09 → GET /ocorrencias/protocolo/{protocolo}. */
    override suspend fun acompanharStatus(protocolo: String): Acompanhamento = chamarApi {
        val dto = api.acompanharStatus(protocolo)
        Acompanhamento(
            protocolo = dto.protocolo,
            status = StatusOcorrencia.deCodigo(dto.status),
            historico = dto.historico.map { RegistroStatus(StatusOcorrencia.deCodigo(it.status), Instant.parse(it.data)) },
        )
    }
}

/** DTO da ocorrência → entidade E-OCORRÊNCIA. */
internal fun OcorrenciaDto.paraEntidade() = Ocorrencia(
    id = id,
    protocolo = protocolo,
    foto = foto,
    local = Local(local.latitude, local.longitude, local.endereco, local.bairro),
    categoria = Categoria.deCodigo(categoria),
    descricao = descricao,
    status = StatusOcorrencia.deCodigo(status),
    criadoEm = Instant.parse(criadoEm),
    atualizadoEm = Instant.parse(atualizadoEm),
    avaliacao = avaliacao?.let { Avaliacao(it.satisfacao, it.comentario, Instant.parse(it.criadoEm)) },
    podeSerAvaliada = podeSerAvaliada,
)

/** A API devolve a foto como caminho (/fotos/<uuid>.jpg); o app precisa do endereço completo. */
fun urlDaFoto(caminho: String): String =
    if (caminho.startsWith("http")) caminho else BuildConfig.API_URL.trimEnd('/') + caminho
