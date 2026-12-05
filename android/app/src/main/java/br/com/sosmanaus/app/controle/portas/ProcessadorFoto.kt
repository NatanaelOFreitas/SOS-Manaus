package br.com.sosmanaus.app.controle.portas

import br.com.sosmanaus.app.entidade.FotoOcorrencia

/**
 * PORTA que transforma a foto tirada pela câmera ou escolhida na galeria em
 * uma imagem pronta para envio (JPEG reduzido, já na orientação certa).
 * Implementada na fronteira por `fronteira/aparelho/ProcessadorFotoAndroid`.
 */
interface ProcessadorFoto {
    /**
     * @param endereco URI da imagem no aparelho (content://...).
     * @return null se a imagem não puder ser lida.
     */
    suspend fun preparar(endereco: String): FotoOcorrencia?
}
