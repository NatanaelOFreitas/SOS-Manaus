package br.com.sosmanaus.app.entidade

/** Foto já preparada para envio (JPEG comprimido). */
class FotoOcorrencia(val bytes: ByteArray, val tipo: String = "image/jpeg") {
    val tamanhoValido: Boolean get() = bytes.isNotEmpty() && bytes.size <= TAMANHO_MAXIMO_BYTES

    companion object {
        /** Mesmo limite da API (RN02): até 5 MB. */
        const val TAMANHO_MAXIMO_BYTES = 5 * 1024 * 1024
    }
}

/**
 * ENTIDADE E-OCORRÊNCIA no momento do registro (UC08 / SD08 registrarOcorrencia()).
 *
 * RN02: foto, local, categoria e descrição são obrigatórios. O app confere antes
 * de enviar; a API confere de novo e é ela quem detecta a ocorrência repetida
 * (SD08 bloqueiaOcorrenciaRepetida(): mesma categoria, aberta, a até 50 m).
 */
data class NovaOcorrencia(
    val foto: FotoOcorrencia? = null,
    val local: Local? = null,
    val categoria: Categoria? = null,
    val descricao: String = "",
) {
    fun validar(): ErrosOcorrencia {
        val texto = descricao.trim()
        return ErrosOcorrencia(
            foto = when {
                foto == null -> "Adicione uma foto do problema."
                !foto.tamanhoValido -> "A foto precisa ter até 5 MB."
                else -> null
            },
            local = if (local == null || !local.valido) "Informe o local do problema." else null,
            categoria = if (categoria == null) "Escolha uma categoria." else null,
            descricao = when {
                texto.length < DESCRICAO_MINIMA -> "Descreva o problema com pelo menos $DESCRICAO_MINIMA caracteres."
                texto.length > DESCRICAO_MAXIMA -> "Use no máximo $DESCRICAO_MAXIMA caracteres."
                else -> null
            },
        )
    }

    companion object {
        const val DESCRICAO_MINIMA = 10
        const val DESCRICAO_MAXIMA = 1000
    }
}

data class ErrosOcorrencia(
    val foto: String? = null,
    val local: String? = null,
    val categoria: String? = null,
    val descricao: String? = null,
) {
    val valido: Boolean get() = listOf(foto, local, categoria, descricao).all { it == null }
}
