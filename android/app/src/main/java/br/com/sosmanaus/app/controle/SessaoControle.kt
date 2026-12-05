package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.ArmazenamentoSessao
import br.com.sosmanaus.app.controle.portas.AutenticacaoGateway
import br.com.sosmanaus.app.controle.portas.FalhaAutenticacao
import br.com.sosmanaus.app.controle.portas.TipoFalha
import br.com.sosmanaus.app.entidade.Credenciais
import br.com.sosmanaus.app.entidade.EstadoSessao
import br.com.sosmanaus.app.entidade.Usuario
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

sealed interface ResultadoLogin {
    data object Sucesso : ResultadoLogin
    data class Falha(val mensagem: String) : ResultadoLogin
}

/**
 * CONTROLE da sessão — lado do app do C-USUÁRIO (UC01 Login / SD01).
 *
 * Existe uma única instância no app (criada no AppContainer). Coordena a
 * API e o armazenamento local pelas portas e publica o estado da sessão
 * para a fronteira (telas) observar. Também guarda o token em memória para
 * o cliente HTTP anexá-lo às chamadas dos outros casos de uso.
 */
class SessaoControle(
    private val gateway: AutenticacaoGateway,
    private val armazenamento: ArmazenamentoSessao,
) {
    private val _estado = MutableStateFlow<EstadoSessao>(EstadoSessao.Carregando)
    val estado: StateFlow<EstadoSessao> = _estado.asStateFlow()

    /** Aviso para a tela de login quando a sessão cai sozinha (token vencido ou conta removida). */
    private val _aviso = MutableStateFlow<String?>(null)
    val aviso: StateFlow<String?> = _aviso.asStateFlow()

    @Volatile
    private var token: String? = null

    /** Token da sessão aberta, usado pelo cliente HTTP (Authorization: Bearer). */
    fun tokenAtual(): String? = token

    /** Ao abrir o app: se houver token salvo e ainda válido, entra direto. */
    suspend fun restaurar() {
        if (_estado.value !is EstadoSessao.Carregando) return

        val salvo = armazenamento.lerToken()
        if (salvo == null) {
            _estado.value = EstadoSessao.Deslogado
            return
        }

        _estado.value = try {
            val usuario = gateway.buscarUsuarioLogado(salvo)
            token = salvo
            EstadoSessao.Logado(usuario)
        } catch (falha: FalhaAutenticacao) {
            // Token vencido ou conta desativada: descarta. Sem internet: mantém o token para depois.
            if (falha.tipo == TipoFalha.SESSAO_EXPIRADA) armazenamento.limpar()
            EstadoSessao.Deslogado
        }
    }

    /** SD01 1: inserirDadosLogin(login, senha). */
    suspend fun entrar(credenciais: Credenciais): ResultadoLogin = try {
        val sessao = gateway.autenticar(credenciais.normalizadas())
        armazenamento.salvarToken(sessao.token)
        token = sessao.token
        _aviso.value = null
        _estado.value = EstadoSessao.Logado(sessao.usuario)
        ResultadoLogin.Sucesso
    } catch (falha: FalhaAutenticacao) {
        ResultadoLogin.Falha(falha.message ?: "Não foi possível entrar. Tente novamente.")
    }

    /** SD07: depois de editar as informações, a tela passa a mostrar os dados novos. */
    fun atualizarUsuario(usuario: Usuario) {
        if (_estado.value is EstadoSessao.Logado) _estado.value = EstadoSessao.Logado(usuario)
    }

    suspend fun sair() {
        armazenamento.limpar()
        token = null
        _estado.value = EstadoSessao.Deslogado
    }

    /**
     * A API respondeu 401 a uma chamada autenticada: o token venceu ou a conta foi
     * removida (SD03). Encerra a sessão e deixa um aviso para a tela de login.
     */
    suspend fun expirar() {
        if (_estado.value !is EstadoSessao.Logado) return
        sair()
        _aviso.value = "Sua sessão expirou. Entre novamente."
    }

    fun limparAviso() {
        _aviso.value = null
    }
}
