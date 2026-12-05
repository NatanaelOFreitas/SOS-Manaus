package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.entidade.ErrosCadastro
import br.com.sosmanaus.app.entidade.NovoCidadao
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** Tudo o que a tela de cadastro (F-CIDADÃO, SD04) precisa desenhar. */
data class CadastroUiState(
    val nome: String = "",
    val email: String = "",
    val telefone: String = "",
    val senha: String = "",
    val confirmacaoSenha: String = "",
    val senhaVisivel: Boolean = false,
    val erros: ErrosCadastro = ErrosCadastro(),
    val erroGeral: String? = null,
    /** Conta criada mas sem login automático: a tela volta para o login com este aviso. */
    val contaCriada: String? = null,
    val carregando: Boolean = false,
)

/**
 * Estado da tela de cadastro (ViewModel, para sobreviver à rotação).
 * Repassa o pedido ao C-CIDADÃO (CidadaoControle), que tem as regras do SD04.
 */
class CadastroControle(private val cidadao: CidadaoControle) : ViewModel() {

    private val _ui = MutableStateFlow(CadastroUiState())
    val ui: StateFlow<CadastroUiState> = _ui.asStateFlow()

    fun aoAlterarNome(valor: String) = _ui.update { it.copy(nome = valor, erros = it.erros.copy(nome = null), erroGeral = null) }
    fun aoAlterarEmail(valor: String) = _ui.update { it.copy(email = valor, erros = it.erros.copy(email = null), erroGeral = null) }
    fun aoAlterarTelefone(valor: String) =
        _ui.update { it.copy(telefone = valor.filter { c -> c.isDigit() || c in " ()-+" }.take(20), erros = it.erros.copy(telefone = null)) }
    fun aoAlterarSenha(valor: String) = _ui.update { it.copy(senha = valor, erros = it.erros.copy(senha = null)) }
    fun aoAlterarConfirmacao(valor: String) =
        _ui.update { it.copy(confirmacaoSenha = valor, erros = it.erros.copy(confirmacaoSenha = null)) }
    fun alternarSenhaVisivel() = _ui.update { it.copy(senhaVisivel = !it.senhaVisivel) }
    fun avisoContaCriadaExibido() = _ui.update { it.copy(contaCriada = null) }

    /** SD04 1: inserirCadastroCidadao(login, senha). */
    fun cadastrar() {
        val atual = _ui.value
        if (atual.carregando) return
        _ui.update { it.copy(carregando = true, erroGeral = null) }

        viewModelScope.launch {
            val resultado = cidadao.processarCadastroCidadao(
                NovoCidadao(atual.nome, atual.email, atual.senha, atual.confirmacaoSenha, atual.telefone),
            )
            _ui.update {
                when (resultado) {
                    // A sessão foi aberta: a navegação troca para o app principal sozinha
                    ResultadoCadastro.Sucesso -> it.copy(carregando = false)
                    is ResultadoCadastro.CriadoSemLogin -> it.copy(carregando = false, contaCriada = resultado.mensagem)
                    is ResultadoCadastro.Recusado ->
                        it.copy(carregando = false, erros = resultado.erros, erroGeral = resultado.mensagem)
                }
            }
        }
    }

    companion object {
        fun fabrica(cidadao: CidadaoControle) = viewModelFactory {
            initializer { CadastroControle(cidadao) }
        }
    }
}
