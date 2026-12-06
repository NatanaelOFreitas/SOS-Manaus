package br.com.sosmanaus.app.controle.portas

import br.com.sosmanaus.app.entidade.Local

/**
 * PORTA para o GPS do aparelho (RFC_02: a localização é detectada automaticamente).
 * Implementada na fronteira por `fronteira/aparelho/LocalizacaoAndroid`.
 * A permissão de localização é pedida pela tela antes de chamar.
 */
interface LocalizacaoGateway {
    /** Posição atual, ou null se o GPS estiver desligado, sem permissão ou sem resposta. */
    suspend fun localAtual(): Local?

    /** Completa endereço e bairro aproximados do ponto. Nunca falha: sem resposta, devolve só as coordenadas. */
    suspend fun descrever(latitude: Double, longitude: Double): Local
}
