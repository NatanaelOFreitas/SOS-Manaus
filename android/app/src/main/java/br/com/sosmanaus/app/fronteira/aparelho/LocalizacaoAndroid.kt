package br.com.sosmanaus.app.fronteira.aparelho

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import androidx.core.os.CancellationSignal
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import br.com.sosmanaus.app.controle.portas.LocalizacaoGateway
import br.com.sosmanaus.app.entidade.Local
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.util.Locale
import kotlin.coroutines.resume

/**
 * FRONTEIRA com o aparelho: implementa a porta LocalizacaoGateway com o GPS do
 * Android (LocationManager) e o Geocoder para endereço e bairro aproximados.
 * Não usa Google Play Services, então funciona em qualquer emulador.
 */
class LocalizacaoAndroid(private val context: Context) : LocalizacaoGateway {

    private val gerenciador = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager

    @SuppressLint("MissingPermission") // a permissão é conferida em temPermissao()
    override suspend fun localAtual(): Local? {
        if (!temPermissao()) return null
        val provedor = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
            .firstOrNull { runCatching { gerenciador.isProviderEnabled(it) }.getOrDefault(false) }
            ?: return null

        val atual = withTimeoutOrNull(TEMPO_MAXIMO_MS) { posicaoAtual(provedor) }
            ?: runCatching { gerenciador.getLastKnownLocation(provedor) }.getOrNull()
        return atual?.let { Local(it.latitude, it.longitude) }
    }

    @Suppress("DEPRECATION") // overload com androidx.core.os.CancellationSignal: existe em todas as versões do core
    @SuppressLint("MissingPermission")
    private suspend fun posicaoAtual(provedor: String): Location? = suspendCancellableCoroutine { continuacao ->
        val cancelamento = CancellationSignal()
        continuacao.invokeOnCancellation { cancelamento.cancel() }
        LocationManagerCompat.getCurrentLocation(
            gerenciador,
            provedor,
            cancelamento,
            ContextCompat.getMainExecutor(context),
        ) { local -> if (continuacao.isActive) continuacao.resume(local) }
    }

    @Suppress("DEPRECATION") // getFromLocation síncrono: simples e roda fora da thread principal
    override suspend fun descrever(latitude: Double, longitude: Double): Local = withContext(Dispatchers.IO) {
        val ponto = Local(latitude, longitude)
        if (!Geocoder.isPresent()) return@withContext ponto
        runCatching {
            val endereco = Geocoder(context, Locale("pt", "BR")).getFromLocation(latitude, longitude, 1)?.firstOrNull()
                ?: return@runCatching ponto
            val rua = listOfNotNull(endereco.thoroughfare, endereco.subThoroughfare).joinToString(", ").ifBlank { null }
            ponto.copy(endereco = rua, bairro = endereco.subLocality?.ifBlank { null })
        }.getOrDefault(ponto)
    }

    private fun temPermissao(): Boolean = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        .any { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }

    private companion object {
        const val TEMPO_MAXIMO_MS = 15_000L
    }
}
