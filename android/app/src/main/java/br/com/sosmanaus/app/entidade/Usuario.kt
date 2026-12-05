package br.com.sosmanaus.app.entidade

/** Atributo `tipoUsuario` de E-USUÁRIO (Diagrama de Classes de Entidades). */
enum class Perfil { CIDADAO, GESTOR, ADMINISTRADOR }

/**
 * ENTIDADE E-USUÁRIO, como o app enxerga (o app só aceita E-CIDADÃO, pelo canal APP_CIDADAO).
 * Kotlin puro: não depende de Android, Compose, Retrofit nem DataStore.
 */
data class Usuario(
    val id: String,
    val nome: String,
    val email: String,
    val perfil: Perfil,
    /** Atributo `telefone` de E-CIDADÃO (só dígitos), quando informado. */
    val telefone: String? = null,
) {
    val primeiroNome: String get() = nome.trim().substringBefore(' ')

    /** Iniciais para o avatar do Perfil: "Maria Silva" → "MS". */
    val iniciais: String
        get() = nome.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
            .let { partes -> (partes.firstOrNull()?.take(1).orEmpty() + (if (partes.size > 1) partes.last().take(1) else "")) }
            .uppercase()

    /** Telefone formatado para exibir: 92991234567 → (92) 99123-4567. */
    val telefoneFormatado: String?
        get() = telefone?.let { NovoCidadao.formatarTelefone(it) }
}
