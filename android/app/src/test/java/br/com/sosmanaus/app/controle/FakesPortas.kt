package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.ArmazenamentoSessao
import br.com.sosmanaus.app.controle.portas.AutenticacaoGateway
import br.com.sosmanaus.app.controle.portas.CidadaoGateway
import br.com.sosmanaus.app.controle.portas.LocalizacaoGateway
import br.com.sosmanaus.app.controle.portas.OcorrenciaGateway
import br.com.sosmanaus.app.controle.portas.ProcessadorFoto
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.controle.portas.SessaoAutenticada
import br.com.sosmanaus.app.entidade.Credenciais
import br.com.sosmanaus.app.entidade.FotoOcorrencia
import br.com.sosmanaus.app.entidade.Local
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.NovoCidadao
import br.com.sosmanaus.app.entidade.Ocorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import br.com.sosmanaus.app.entidade.Usuario
import java.time.Instant

/**
 * Implementações falsas das portas. Permitem testar os controles sem
 * rede e sem Android, o que só é possível porque o controle depende das
 * interfaces, e não do Retrofit ou do DataStore.
 */
class GatewayFalso : AutenticacaoGateway {
    var respostaLogin: Result<SessaoAutenticada> = Result.failure(IllegalStateException("não configurado"))
    var respostaMe: Result<Usuario> = Result.failure(IllegalStateException("não configurado"))
    val credenciaisRecebidas = mutableListOf<Credenciais>()

    override suspend fun autenticar(credenciais: Credenciais): SessaoAutenticada {
        credenciaisRecebidas += credenciais
        return respostaLogin.getOrElse { throw it }
    }

    override suspend fun buscarUsuarioLogado(token: String): Usuario =
        respostaMe.getOrElse { throw it }
}

class ArmazenamentoFalso(var token: String? = null) : ArmazenamentoSessao {
    override suspend fun lerToken() = token
    override suspend fun salvarToken(token: String) {
        this.token = token
    }
    override suspend fun limpar() {
        token = null
    }
}

/** Porta do C-CIDADÃO falsa: guarda o que seria enviado à API (SD04). */
class CidadaoGatewayFalso : CidadaoGateway {
    var resposta: Result<Usuario> = Result.failure(IllegalStateException("não configurado"))
    val cadastros = mutableListOf<NovoCidadao>()

    override suspend fun cadastrar(novo: NovoCidadao): Usuario {
        cadastros += novo
        return resposta.getOrElse { throw it }
    }
}

/** Porta do C-OCORRÊNCIA falsa (SD05, SD08, SD09). */
class OcorrenciaGatewayFalso : OcorrenciaGateway {
    var respostaRegistro: Result<Ocorrencia> = Result.failure(IllegalStateException("não configurado"))
    var respostaMinhas: Result<List<Ocorrencia>> = Result.success(emptyList())
    var respostaAcompanhamento: Result<Acompanhamento> = Result.failure(IllegalStateException("não configurado"))
    val registros = mutableListOf<NovaOcorrencia>()
    var chamadasMinhas = 0

    override suspend fun registrar(nova: NovaOcorrencia): Ocorrencia {
        registros += nova
        return respostaRegistro.getOrElse { throw it }
    }

    override suspend fun listarMinhas(): List<Ocorrencia> {
        chamadasMinhas++
        return respostaMinhas.getOrElse { throw it }
    }

    override suspend fun acompanharStatus(protocolo: String): Acompanhamento = respostaAcompanhamento.getOrElse { throw it }
}

/** GPS falso. */
class LocalizacaoFalsa(var atual: Local? = null) : LocalizacaoGateway {
    override suspend fun localAtual(): Local? = atual
    override suspend fun descrever(latitude: Double, longitude: Double) = Local(latitude, longitude, "Av. Eduardo Ribeiro", "Centro")
}

/** Processador de foto falso: qualquer endereço vira uma "foto" de 3 bytes; "ruim" falha. */
class ProcessadorFotoFalso : ProcessadorFoto {
    override suspend fun preparar(endereco: String): FotoOcorrencia? =
        if (endereco == "ruim") null else FotoOcorrencia(byteArrayOf(1, 2, 3))
}

/** Ocorrência de exemplo para os testes. */
fun ocorrenciaExemplo(
    id: String = "o1",
    numero: Int = 1,
    status: StatusOcorrencia = StatusOcorrencia.RC,
) = Ocorrencia(
    id = id,
    protocolo = "SOS-2026-%05d".format(numero),
    foto = "/fotos/$id.jpg",
    local = Local(-3.1316, -60.0233, bairro = "Centro"),
    categoria = Categoria.BURACO,
    descricao = "Buraco grande na Av. Eduardo Ribeiro",
    status = status,
    criadoEm = Instant.parse("2026-12-05T12:00:00Z"),
    atualizadoEm = Instant.parse("2026-12-05T12:00:00Z"),
)
