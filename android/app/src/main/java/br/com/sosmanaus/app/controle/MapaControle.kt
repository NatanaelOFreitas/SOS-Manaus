package br.com.sosmanaus.app.controle

import br.com.sosmanaus.app.controle.portas.FalhaApi
import br.com.sosmanaus.app.controle.portas.MapaGateway
import br.com.sosmanaus.app.entidade.AreaMapa
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.MarcadorOcorrencia

/**
 * CONTROLE C-MAPA (Diagrama de Classes Geral), lado do app.
 *
 * Caso de uso UC11 Ver mapa das ocorrências (SD11 / VCP11):
 *   1       solicitarVisualizaMapa()        Usuário do app → F-MAPA (MapaScreen)
 *   1.1     processaVisualizarMapa(local)   → este controle
 *   1.1.1   acessarMapa(local)              → E-OCORRÊNCIA (na API), que devolve os marcadores
 */
class MapaControle(private val gateway: MapaGateway) {

    /** SD11 1.1 processaVisualizarMapa(local): `local` = centro e raio da área visível. */
    suspend fun processaVisualizarMapa(area: AreaMapa, categoria: Categoria? = null): Result<List<MarcadorOcorrencia>> = try {
        Result.success(gateway.visualizarMapa(area.limitada(), categoria))
    } catch (falha: FalhaApi) {
        Result.failure(falha)
    }
}
