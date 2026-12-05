package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.OcorrenciaGateway
import br.com.sosmanaus.app.entidade.Acompanhamento
import br.com.sosmanaus.app.entidade.ErrosOcorrencia
import br.com.sosmanaus.app.entidade.NovaOcorrencia
import br.com.sosmanaus.app.entidade.Ocorrencia
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

sealed interface ResultadoRegistro {
    /** 1.1.1.3 registrarOcorrencia(): ocorrência criada, com o protocolo (RN01). */
    data class Sucesso(val ocorrencia: Ocorrencia) : ResultadoRegistro

    /** 1.1.1.2.1.1 mensagemOcorrenciaDuplicada(): o mesmo problema já está aberto. */
    data class Duplicada(val protocoloExistente: String?, val mensagem: String) : ResultadoRegistro

    data class Recusado(val erros: ErrosOcorrencia = ErrosOcorrencia(), val mensagem: String? = null) : ResultadoRegistro
}

/**
 * CONTROLE C-OCORRÊNCIA (Diagrama de Classes Geral), lado do app.
 *
 * Casos de uso do ator Cidadão (um método por diagrama de sequência):
 *   UC08 Registrar ocorrência ........ SD08 processaRegistroOcorrencia
 *   UC05 Visualizar ocorrências ...... SD05 processaVisualizarOcorrenciasCidadao
 *   UC09 Acompanhar status ........... SD09 acessaAcompanharStatus
 *
 * Existe uma única instância (AppContainer). Guarda a lista "minhas ocorrências"
 * para as telas Início, Solicitações e Detalhes mostrarem os mesmos dados.
 * Fala com a API pela porta OcorrenciaGateway: não conhece HTTP nem Compose.
 */
class OcorrenciaControle(private val gateway: OcorrenciaGateway) {

    private val _minhas = MutableStateFlow<List<Ocorrencia>?>(null)

    /** Ocorrências do cidadão logado, mais recentes primeiro; null = ainda não carregadas. */
    val minhas: StateFlow<List<Ocorrencia>?> = _minhas.asStateFlow()

    private var donoDaLista: String? = null

    /** Ocorrências vistas fora da lista (ex.: recém-registrada antes de a lista ser carregada). */
    private val avulsas = mutableMapOf<String, Ocorrencia>()

    /** Ao entrar com outra conta, a lista da conta anterior é descartada. */
    fun iniciarSessao(idUsuario: String) {
        if (donoDaLista != idUsuario) {
            donoDaLista = idUsuario
            _minhas.value = null
            avulsas.clear()
        }
    }

    /**
     * SD08 – Registrar ocorrência.
     * A entidade confere a RN02 (foto, local, categoria e descrição); a API gera o
     * protocolo ou bloqueia a ocorrência repetida (1.1.1.2 bloqueiaOcorrenciaRepetida).
     */
    suspend fun processaRegistroOcorrencia(nova: NovaOcorrencia): ResultadoRegistro {
        val erros = nova.validar()
        if (!erros.valido) return ResultadoRegistro.Recusado(erros)

        return try {
            val criada = gateway.registrar(nova.copy(descricao = nova.descricao.trim()))
            avulsas[criada.id] = criada
            _minhas.update { atual -> atual?.let { listOf(criada) + it } }
            ResultadoRegistro.Sucesso(criada)
        } catch (falha: FalhaApi) {
            when (falha.codigo) {
                CODIGO_DUPLICADA -> ResultadoRegistro.Duplicada(falha.protocoloExistente, falha.message ?: "Este problema já foi registrado.")
                CODIGO_DESCRICAO -> ResultadoRegistro.Recusado(ErrosOcorrencia(descricao = falha.message))
                CODIGO_FOTO -> ResultadoRegistro.Recusado(ErrosOcorrencia(foto = falha.message))
                CODIGO_LOCAL -> ResultadoRegistro.Recusado(ErrosOcorrencia(local = falha.message))
                else -> ResultadoRegistro.Recusado(mensagem = falha.message ?: "Não foi possível enviar a ocorrência.")
            }
        }
    }

    /** SD05 – Visualizar ocorrências: 1.1.1 visualizarOcorrenciasCidadao(). */
    suspend fun processaVisualizarOcorrenciasCidadao(): Result<List<Ocorrencia>> = try {
        val lista = gateway.listarMinhas()
        _minhas.value = lista
        Result.success(lista)
    } catch (falha: FalhaApi) {
        Result.failure(falha)
    }

    /** SD09 – Acompanhar status: 1.1.1 acompanharStatus(protocolo) → ReturnStatus. */
    suspend fun acessaAcompanharStatus(protocolo: String): Result<Acompanhamento> = try {
        Result.success(gateway.acompanharStatus(protocolo))
    } catch (falha: FalhaApi) {
        Result.failure(falha)
    }

    /** Ocorrência já carregada na lista (Detalhes abre na hora, sem esperar a rede). */
    fun buscarNaLista(id: String): Ocorrencia? = _minhas.value?.firstOrNull { it.id == id } ?: avulsas[id]

    /** Mantém a lista em dia quando uma tela recebe uma versão mais nova de uma ocorrência. */
    fun atualizarNaLista(ocorrencia: Ocorrencia) {
        if (ocorrencia.id in avulsas) avulsas[ocorrencia.id] = ocorrencia
        _minhas.update { lista -> lista?.map { if (it.id == ocorrencia.id) ocorrencia else it } }
    }

    private companion object {
        const val CODIGO_DUPLICADA = "OCORRENCIA_DUPLICADA"
        const val CODIGO_DESCRICAO = "DESCRICAO_INVALIDA"
        const val CODIGO_FOTO = "FOTO_INVALIDA"
        const val CODIGO_LOCAL = "LOCAL_INVALIDO"
    }
}
