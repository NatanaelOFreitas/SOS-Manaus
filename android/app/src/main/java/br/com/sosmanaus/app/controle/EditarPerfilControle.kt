package br.com.sosmanaus.app.controle

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import br.com.sosmanaus.app.entidade.EdicaoCidadao
import br.com.sosmanaus.app.entidade.ErrosCadastro
import br.com.sosmanaus.app.entidade.Usuario
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class EditarPerfilUiState(
    val nome: String,
    val telefone: String,
    val erros: ErrosCadastro = ErrosCadastro(),
    val erroGeral: String? = null,
    val salvando: Boolean = false,
    /** Mensagem de conclusão: a tela volta ao Perfil e mostra o aviso. */
    val concluido: String? = null,
)

/** Estado da tela "Editar informações" (F-CIDADÃO, UC07 / SD07). As regras ficam no C-CIDADÃO. */
class EditarPerfilControle(private val cidadao: CidadaoControle, private val usuario: Usuario) : ViewModel() {

    private val _ui = MutableStateFlow(EdicaoCidadao.de(usuario).let { EditarPerfilUiState(it.nome, it.telefone) })
    val ui: StateFlow<EditarPerfilUiState> = _ui.asStateFlow()

    fun aoAlterarNome(valor: String) = _ui.update { it.copy(nome = valor, erros = it.erros.copy(nome = null), erroGeral = null) }

    fun aoAlterarTelefone(valor: String) =
        _ui.update { it.copy(telefone = valor.filter { c -> c.isDigit() || c in " ()-+" }.take(20), erros = it.erros.copy(telefone = null)) }

    /** SD07 1: editarInformacao(). */
    fun salvar() {
        val atual = _ui.value
        if (atual.salvando) return
        _ui.update { it.copy(salvando = true, erroGeral = null) }
        viewModelScope.launch {
            val resultado = cidadao.editarInformacao(usuario, EdicaoCidadao(atual.nome, atual.telefone))
            _ui.update {
                when (resultado) {
                    is ResultadoEdicao.Sucesso -> it.copy(salvando = false, concluido = "Seus dados foram atualizados.")
                    ResultadoEdicao.SemAlteracao -> it.copy(salvando = false, concluido = "Nenhum dado foi alterado.")
                    is ResultadoEdicao.Recusado -> it.copy(salvando = false, erros = resultado.erros, erroGeral = resultado.mensagem)
                }
            }
        }
    }

    companion object {
        fun fabrica(cidadao: CidadaoControle, usuario: Usuario) =
            viewModelFactory { initializer { EditarPerfilControle(cidadao, usuario) } }
    }
}
