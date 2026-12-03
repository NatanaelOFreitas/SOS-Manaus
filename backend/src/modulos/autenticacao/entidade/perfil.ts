/** UC02/UC04/UC17: perfis dos atores definidos nos diagramas de casos de uso. */
export enum Perfil {
  CIDADAO = 'CIDADAO',
  GESTOR = 'GESTOR',
  ADMINISTRADOR = 'ADMINISTRADOR',
}

/** Canais (clientes) pelos quais o sistema pode ser acessado. */
export enum Canal {
  APP_CIDADAO = 'APP_CIDADAO',
  PAINEL_PREFEITURA = 'PAINEL_PREFEITURA',
}

/** Regra de negócio: quais perfis podem entrar em cada canal. */
export const PERFIS_PERMITIDOS_POR_CANAL: Readonly<Record<Canal, readonly Perfil[]>> = {
  [Canal.APP_CIDADAO]: [Perfil.CIDADAO],
  [Canal.PAINEL_PREFEITURA]: [Perfil.GESTOR, Perfil.ADMINISTRADOR],
};
