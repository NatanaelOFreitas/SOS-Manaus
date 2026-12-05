import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SessaoProvider } from './controle/SessaoControle';
import { App } from './fronteira/App';
import './fronteira/estilos.css';

/**
 * Painel da prefeitura (camada de apresentação web), em Fronteira → Controle → Entidade:
 *   src/fronteira  telas React e a FRONTEIRA com a API (api/ClienteApi.ts)
 *   src/controle   hooks que coordenam cada caso de uso (equivalem aos C-* dos diagramas)
 *   src/entidade   tipos e regras de E-USUÁRIO e E-OCORRÊNCIA usados pela tela
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessaoProvider>
      <App />
    </SessaoProvider>
  </StrictMode>,
);
