/**
 * Perfis de usuário.
 *
 * Diagrama de Classes de Entidades: atributo `tipoUsuario` de E-USUÁRIO, que
 * distingue as especializações E-CIDADÃO, E-GESTOR e E-ADMINISTRADOR.
 * Diagrama de Casos de Uso: atores Cidadão, Gestor Público e Administrador.
 */
export enum Perfil {
  CIDADAO = 'CIDADAO',
  GESTOR = 'GESTOR',
  ADMINISTRADOR = 'ADMINISTRADOR',
}

/**
 * Canais (clientes) pelos quais o sistema é acessado.
 *
 * Diagrama de Casos de Uso: "Usuário do app" (Cidadão) usa o aplicativo;
 * Gestor Público e Administrador usam o painel da prefeitura.
 * Complementa o SD01 (Login): é o que permite à entidade decidir o acesso.
 */
export enum Canal {
  APP_CIDADAO = 'APP_CIDADAO',
  PAINEL_PREFEITURA = 'PAINEL_PREFEITURA',
}

/** SD01 1.1.2 / 1.1.3: regra que decide se o acesso é liberado ou negado em cada canal. */
export const PERFIS_PERMITIDOS_POR_CANAL: Readonly<Record<Canal, readonly Perfil[]>> = {
  [Canal.APP_CIDADAO]: [Perfil.CIDADAO],
  [Canal.PAINEL_PREFEITURA]: [Perfil.GESTOR, Perfil.ADMINISTRADOR],
};

/**
 * Cadastro feito pela própria pessoa, em cada canal (tela de cadastro do app e do painel).
 *
 * - App: só cidadão (UC04 / SD04).
 * - Painel: só administrador (UC17 / SD17, autocadastro com o código de acesso da prefeitura).
 *   O cidadão é mandado para o app, e o gestor é cadastrado por um administrador (UC02 / SD02).
 */
export const PERFIS_COM_AUTOCADASTRO_POR_CANAL: Readonly<Record<Canal, readonly Perfil[]>> = {
  [Canal.APP_CIDADAO]: [Perfil.CIDADAO],
  [Canal.PAINEL_PREFEITURA]: [Perfil.ADMINISTRADOR],
};

export function ehPerfil(valor: unknown): valor is Perfil {
  return typeof valor === 'string' && (Object.values(Perfil) as string[]).includes(valor);
}
