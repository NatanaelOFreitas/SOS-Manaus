/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Endereço da API (build arg VITE_API_URL no Docker). */
  readonly VITE_API_URL?: string;
  /** Página de download do app do cidadão (container `mobile`), mostrada quando um cidadão tenta usar o painel. */
  readonly VITE_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
