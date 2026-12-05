package br.com.sosmanaus.app.entidade

/**
 * ENTIDADE E-CIDADÃO no momento do cadastro (UC04 / SD04 registrarContaCidadao()).
 *
 * Guarda o que o cidadão digitou e as mesmas regras de formato que a API aplica
 * (nome, login = e-mail, senha e telefone), para avisar o erro antes de enviar.
 * A regra de login repetido (bloqueiaContaRepetida) continua sendo da API.
 */
data class NovoCidadao(
    val nome: String,
    val email: String,
    val senha: String,
    val confirmacaoSenha: String,
    val telefone: String = "",
) {

    fun validar(): ErrosCadastro {
        val credenciais = Credenciais(email, senha).validar()
        val digitos = telefone.filter(Char::isDigit)
        return ErrosCadastro(
            nome = when {
                nome.isBlank() -> "Informe seu nome."
                nome.trim().length > TAMANHO_MAXIMO_NOME -> "Use no máximo $TAMANHO_MAXIMO_NOME caracteres."
                else -> null
            },
            email = credenciais.email,
            senha = credenciais.senha
                ?: if (senha.toByteArray(Charsets.UTF_8).size > TAMANHO_MAXIMO_SENHA_BYTES) "A senha é longa demais." else null,
            confirmacaoSenha = when {
                confirmacaoSenha.isEmpty() -> "Confirme sua senha."
                confirmacaoSenha != senha -> "As senhas não conferem."
                else -> null
            },
            // Telefone é opcional; se vier, precisa ter DDD + número (10 a 13 dígitos), como em E-CIDADÃO da API
            telefone = if (telefone.isNotBlank() && digitos.length !in 10..13) "Informe o telefone com DDD." else null,
        )
    }

    /** Como os dados seguem para a API: sem espaços, e-mail minúsculo, telefone só com dígitos ou null. */
    fun normalizado(): NovoCidadao = copy(
        nome = nome.trim().replace(Regex("\\s+"), " "),
        email = email.trim().lowercase(),
        telefone = telefone.filter(Char::isDigit),
    )

    val telefoneOuNulo: String? get() = telefone.filter(Char::isDigit).ifEmpty { null }

    companion object {
        const val TAMANHO_MAXIMO_NOME = 120

        /** Limite do bcrypt usado pela API. */
        const val TAMANHO_MAXIMO_SENHA_BYTES = 72

        /** 92991234567 → (92) 99123-4567; 9233214567 → (92) 3321-4567. */
        fun formatarTelefone(texto: String): String {
            val d = texto.filter(Char::isDigit)
            return when (d.length) {
                11 -> "(${d.take(2)}) ${d.substring(2, 7)}-${d.substring(7)}"
                10 -> "(${d.take(2)}) ${d.substring(2, 6)}-${d.substring(6)}"
                else -> d
            }
        }
    }
}

data class ErrosCadastro(
    val nome: String? = null,
    val email: String? = null,
    val senha: String? = null,
    val confirmacaoSenha: String? = null,
    val telefone: String? = null,
) {
    val valido: Boolean get() = listOf(nome, email, senha, confirmacaoSenha, telefone).all { it == null }
}
