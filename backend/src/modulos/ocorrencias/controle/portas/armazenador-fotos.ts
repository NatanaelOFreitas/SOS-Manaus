export type TipoImagem = 'image/jpeg' | 'image/png' | 'image/webp';

/** Foto já decodificada e conferida pela fronteira. */
export interface FotoRecebida {
  conteudo: Buffer;
  tipo: TipoImagem;
}

/**
 * Porta usada pelo C-OCORRÊNCIA para guardar a foto do problema (SD08, atributo
 * `foto : String` de E-OCORRÊNCIA). Devolve o endereço da foto guardada, que vira
 * o valor do atributo.
 *
 * Hoje a implementação grava em disco (`infraestrutura/disco-armazenador-fotos.ts`);
 * o ADR-10 prevê trocar por um armazenamento S3-compatible sem mudar o controle.
 */
export abstract class ArmazenadorFotos {
  abstract salvar(foto: FotoRecebida): Promise<string>;
}
