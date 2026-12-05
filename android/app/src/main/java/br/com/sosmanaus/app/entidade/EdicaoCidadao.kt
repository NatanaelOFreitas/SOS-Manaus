package br.com.sosmanaus.app.entidade

/**
 * ENTIDADE: alteração dos dados do cidadão (UC07 / SD07).
 * 1.1.1 E-USUÁRIO.editarUsuario() → nome; 1.1.1.1 E-CIDADÃO.editarInformacao(telefone).
 * Telefone vazio = apagar o telefone. As regras são as mesmas do cadastro (NovoCidadao).
 */
data class EdicaoCidadao(val nome: String, val telefone: String) {

    fun validar(): ErrosCadastro {
        val erros = NovoCidadao(nome, "x@x.com", "123456", "123456", telefone).validar()
        return ErrosCadastro(nome = erros.nome, telefone = erros.telefone)
    }

    val nomeNormalizado: String get() = nome.trim().replace(Regex("\\s+"), " ")

    /** Só dígitos; null quando o cidadão apagou o telefone. */
    val telefoneOuNulo: String? get() = telefone.filter(Char::isDigit).ifEmpty { null }

    /** Há algo diferente do que já está salvo? */
    fun alteraAlgo(atual: Usuario): Boolean = nomeNormalizado != atual.nome || telefoneOuNulo != atual.telefone

    companion object {
        fun de(usuario: Usuario) = EdicaoCidadao(usuario.nome, usuario.telefoneFormatado.orEmpty())
    }
}
