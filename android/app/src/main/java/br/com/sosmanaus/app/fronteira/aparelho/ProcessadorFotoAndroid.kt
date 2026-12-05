package br.com.sosmanaus.app.fronteira.aparelho

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import br.com.sosmanaus.app.controle.portas.ProcessadorFoto
import br.com.sosmanaus.app.entidade.FotoOcorrencia
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.min

/**
 * FRONTEIRA com o aparelho: implementa a porta ProcessadorFoto.
 *
 * Lê a foto da câmera ou da galeria, gira conforme o EXIF (fotos de celular
 * costumam vir "deitadas"), reduz o lado maior para 1600 px e comprime em JPEG.
 * Uma foto de 12 MP vira ~300–600 KB, bem abaixo do limite de 5 MB da API.
 */
class ProcessadorFotoAndroid(private val context: Context) : ProcessadorFoto {

    override suspend fun preparar(endereco: String): FotoOcorrencia? = withContext(Dispatchers.IO) {
        runCatching { comprimir(Uri.parse(endereco)) }.getOrNull()
    }

    private fun comprimir(uri: Uri): FotoOcorrencia? {
        val leitor = context.contentResolver

        // 1) Só as dimensões, para decodificar já reduzida e não estourar a memória
        val dimensoes = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        leitor.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, dimensoes) }
        if (dimensoes.outWidth <= 0 || dimensoes.outHeight <= 0) return null

        var amostra = 1
        while (max(dimensoes.outWidth, dimensoes.outHeight) / (amostra * 2) >= LADO_MAXIMO) amostra *= 2
        val original = leitor.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = amostra })
        } ?: return null

        // 2) Orientação e tamanho final
        val rotacao = runCatching { leitor.openInputStream(uri)?.use { ExifInterface(it).rotationDegrees } }.getOrNull() ?: 0
        val escala = min(1f, LADO_MAXIMO.toFloat() / max(original.width, original.height))
        val matriz = Matrix().apply {
            postScale(escala, escala)
            postRotate(rotacao.toFloat())
        }
        val final = Bitmap.createBitmap(original, 0, 0, original.width, original.height, matriz, true)

        // 3) JPEG
        val saida = ByteArrayOutputStream()
        final.compress(Bitmap.CompressFormat.JPEG, QUALIDADE_JPEG, saida)
        return FotoOcorrencia(saida.toByteArray(), "image/jpeg")
    }

    private companion object {
        const val LADO_MAXIMO = 1600
        const val QUALIDADE_JPEG = 80
    }
}
