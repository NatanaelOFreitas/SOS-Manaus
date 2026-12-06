package br.com.sosmanaus.app.fronteira.mapa

import android.annotation.SuppressLint
import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import br.com.sosmanaus.app.BuildConfig
import br.com.sosmanaus.app.R
import br.com.sosmanaus.app.entidade.AreaMapa
import br.com.sosmanaus.app.entidade.Local
import org.osmdroid.config.Configuration
import org.osmdroid.events.DelayedMapListener
import org.osmdroid.events.MapEventsReceiver
import org.osmdroid.events.MapListener
import org.osmdroid.events.ScrollEvent
import org.osmdroid.events.ZoomEvent
import org.osmdroid.tileprovider.tilesource.TileSourceFactory
import org.osmdroid.util.GeoPoint
import org.osmdroid.views.CustomZoomButtonsController
import org.osmdroid.views.MapView
import org.osmdroid.views.overlay.MapEventsOverlay
import org.osmdroid.views.overlay.Marker
import java.io.File

/** Um alfinete no mapa. */
data class MarcadorMapa(
    val id: String,
    val latitude: Double,
    val longitude: Double,
    val titulo: String,
    val cor: Color,
)

/**
 * Configuração do osmdroid (OpenStreetMap). Chamada uma vez, ao abrir o app.
 * O cache dos "azulejos" do mapa fica na pasta privada do app, sem pedir permissão de armazenamento.
 */
fun configurarMapa(context: Context) {
    Configuration.getInstance().apply {
        load(context, context.getSharedPreferences("osmdroid", Context.MODE_PRIVATE))
        userAgentValue = BuildConfig.APPLICATION_ID // exigido pela política de uso do OpenStreetMap
        osmdroidBasePath = File(context.cacheDir, "osmdroid")
        osmdroidTileCache = File(context.cacheDir, "osmdroid/tiles")
    }
}

/**
 * FRONTEIRA: mapa do OpenStreetMap (osmdroid) dentro do Compose.
 *
 * @param centro para onde o mapa vai sempre que este valor mudar.
 * @param aoTocar toque no mapa (SD08: ajustar o ponto da ocorrência). null = só visualização.
 * @param aoTocarMarcador toque em um alfinete (SD11: abrir a ocorrência).
 * @param aoMover a área visível mudou (SD11: buscar as ocorrências da área); avisa depois que o gesto para.
 */
@SuppressLint("ClickableViewAccessibility")
@Composable
fun MapaOsm(
    centro: Local,
    modifier: Modifier = Modifier,
    zoom: Double = 16.0,
    marcadores: List<MarcadorMapa> = emptyList(),
    aoTocar: ((latitude: Double, longitude: Double) -> Unit)? = null,
    aoTocarMarcador: ((id: String) -> Unit)? = null,
    interativo: Boolean = true,
    aoMover: ((AreaMapa) -> Unit)? = null,
) {
    val context = LocalContext.current
    val ciclo = LocalLifecycleOwner.current.lifecycle
    val tocar by rememberUpdatedState(aoTocar)
    val tocarMarcador by rememberUpdatedState(aoTocarMarcador)
    val mover by rememberUpdatedState(aoMover)

    val mapa = remember {
        MapView(context).apply {
            setTileSource(TileSourceFactory.MAPNIK)
            setMultiTouchControls(interativo)
            isTilesScaledToDpi = true
            zoomController.setVisibility(CustomZoomButtonsController.Visibility.NEVER)
            controller.setZoom(zoom)
            controller.setCenter(GeoPoint(centro.latitude, centro.longitude))
            // Dentro de uma tela com rolagem, o gesto no mapa move o mapa, e não a tela
            setOnTouchListener { view, _ ->
                view.parent?.requestDisallowInterceptTouchEvent(interativo)
                !interativo
            }
            // SD11: centro e raio da área visível, 600 ms depois que o cidadão para de mexer
            addMapListener(
                DelayedMapListener(
                    object : MapListener {
                        override fun onScroll(event: ScrollEvent?): Boolean = avisarArea(this@apply, mover)
                        override fun onZoom(event: ZoomEvent?): Boolean = avisarArea(this@apply, mover)
                    },
                    600,
                ),
            )
        }
    }

    DisposableEffect(ciclo) {
        val observador = LifecycleEventObserver { _, evento ->
            when (evento) {
                Lifecycle.Event.ON_RESUME -> mapa.onResume()
                Lifecycle.Event.ON_PAUSE -> mapa.onPause()
                else -> Unit
            }
        }
        ciclo.addObserver(observador)
        onDispose {
            ciclo.removeObserver(observador)
            mapa.onDetach()
        }
    }

    LaunchedEffect(centro.latitude, centro.longitude, zoom) {
        mapa.controller.animateTo(GeoPoint(centro.latitude, centro.longitude), zoom, 600L)
    }

    AndroidView(
        factory = { mapa },
        modifier = modifier,
        update = { visao ->
            visao.overlays.clear()
            visao.overlays.add(
                MapEventsOverlay(object : MapEventsReceiver {
                    override fun singleTapConfirmedHelper(ponto: GeoPoint): Boolean {
                        val acao = tocar ?: return false
                        acao(ponto.latitude, ponto.longitude)
                        return true
                    }

                    override fun longPressHelper(ponto: GeoPoint): Boolean = false
                }),
            )
            marcadores.forEach { dados ->
                visao.overlays.add(
                    Marker(visao).apply {
                        position = GeoPoint(dados.latitude, dados.longitude)
                        setAnchor(Marker.ANCHOR_CENTER, Marker.ANCHOR_BOTTOM)
                        title = dados.titulo
                        icon = ContextCompat.getDrawable(visao.context, R.drawable.marcador_mapa)?.mutate()?.apply {
                            setTint(dados.cor.toArgb())
                        }
                        setOnMarkerClickListener { _, _ ->
                            tocarMarcador?.invoke(dados.id)
                            true
                        }
                    },
                )
            }
            visao.invalidate()
        },
    )
}

/** Converte a área visível do osmdroid no `local` do SD11 (centro + raio em metros). */
private fun avisarArea(mapa: MapView, aoMover: ((AreaMapa) -> Unit)?): Boolean {
    val acao = aoMover ?: return false
    val centro = mapa.mapCenter
    val raio = mapa.boundingBox.diagonalLengthInMeters / 2
    if (raio > 0) acao(AreaMapa(Local(centro.latitude, centro.longitude), raio))
    return false
}
