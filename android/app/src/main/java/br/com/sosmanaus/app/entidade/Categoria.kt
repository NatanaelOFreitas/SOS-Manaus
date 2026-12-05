package br.com.sosmanaus.app.entidade

/**
 * Atributo `categoria` de E-OCORRÊNCIA: as categorias do protótipo
 * (mesmos códigos da API, ver Swagger → schema Categoria).
 */
enum class Categoria(val rotulo: String) {
    BURACO("Buraco"),
    ILUMINACAO("Iluminação"),
    LIXO("Lixo"),
    ALAGAMENTO("Alagamento"),
    AGUA_ESGOTO("Água e esgoto"),
    SEGURANCA("Segurança"),
    OUTROS("Outros");

    companion object {
        /** Código vindo da API; categoria desconhecida vira OUTROS em vez de derrubar o app. */
        fun deCodigo(codigo: String): Categoria = entries.firstOrNull { it.name == codigo } ?: OUTROS
    }
}
