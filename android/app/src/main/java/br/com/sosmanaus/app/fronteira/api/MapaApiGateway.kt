package br.com.sosmanaus.app.fronteira.api

import br.com.sosmanaus.app.controle.portas.MapaGateway
import br.com.sosmanaus.app.entidade.AreaMapa
import br.com.sosmanaus.app.entidade.Categoria
import br.com.sosmanaus.app.entidade.MarcadorOcorrencia
import br.com.sosmanaus.app.entidade.StatusOcorrencia
import java.time.Instant

/** FRONTEIRA com a API: implementa a porta MapaGateway (rota de F-MAPA no servidor). */
class MapaApiGateway(private val api: SosManausApi) : MapaGateway {

    /** SD11 → GET /mapa. */
    override suspend fun visualizarMapa(area: AreaMapa, categoria: Categoria?): List<MarcadorOcorrencia> = chamarApi {
        api.mapa(area.centro.latitude, area.centro.longitude, area.raioMetros.toInt(), categoria?.name).marcadores.map {
            MarcadorOcorrencia(
                id = it.id,
                protocolo = it.protocolo,
                latitude = it.latitude,
                longitude = it.longitude,
                bairro = it.bairro,
                categoria = Categoria.deCodigo(it.categoria),
                status = StatusOcorrencia.deCodigo(it.status),
                descricao = it.descricao,
                criadoEm = Instant.parse(it.criadoEm),
            )
        }
    }
}
