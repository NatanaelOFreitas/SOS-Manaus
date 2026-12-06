package br.com.sosmanaus.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import br.com.sosmanaus.app.fronteira.ui.NavegacaoSosManaus
import br.com.sosmanaus.app.fronteira.ui.tema.SosManausTheme

/** Ponto de entrada do Android: só aplica o tema e entrega as dependências à navegação. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val container = (application as SosManausApplication).container

        setContent {
            SosManausTheme {
                NavegacaoSosManaus(container)
            }
        }
    }
}
