package br.com.sosmanaus.app.controle.portas

import br.com.sosmanaus.app.entidade.AreaMapa
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.MarcadorOcorrencia

/**
 * PORTA do C-MAPA para a API (fronteira F-MAPA do servidor).
 * Implementada na fronteira por `fronteira/api/MapaApiGateway`.
 */
interface MapaGateway {
    /** SD11 1: solicitarVisualizaMapa() → GET /mapa?latitude&longitude&raio&categoria. @throws FalhaApi */
    suspend fun visualizarMapa(area: AreaMapa, categoria: Categoria?): List<MarcadorOcorrencia>
}
