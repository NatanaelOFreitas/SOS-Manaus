/**
 * Atributo `categoria` de E-OCORRÊNCIA (Diagrama de Classes de Entidades).
 * Valores: categorias definidas no protótipo do Design Sprint.
 * Usado no SD08 (registrar), SD12 (filtrar, RN07) e SD14 (buscarProtocolo(protocolo, categoria)).
 */
export enum Categoria {
  BURACO = 'BURACO',
  ILUMINACAO = 'ILUMINACAO',
  LIXO = 'LIXO',
  ALAGAMENTO = 'ALAGAMENTO',
  AGUA_ESGOTO = 'AGUA_ESGOTO',
  SEGURANCA = 'SEGURANCA',
  OUTROS = 'OUTROS',
}

export const ROTULO_CATEGORIA: Readonly<Record<Categoria, string>> = {
  [Categoria.BURACO]: 'Buraco',
  [Categoria.ILUMINACAO]: 'Iluminação',
  [Categoria.LIXO]: 'Lixo',
  [Categoria.ALAGAMENTO]: 'Alagamento',
  [Categoria.AGUA_ESGOTO]: 'Água e esgoto',
  [Categoria.SEGURANCA]: 'Segurança',
  [Categoria.OUTROS]: 'Outros',
};

export function ehCategoria(valor: unknown): valor is Categoria {
  return typeof valor === 'string' && (Object.values(Categoria) as string[]).includes(valor);
}
