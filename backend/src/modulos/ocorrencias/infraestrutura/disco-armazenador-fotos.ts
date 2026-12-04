import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ArmazenadorFotos, FotoRecebida, TipoImagem } from '../controle/portas/armazenador-fotos';

const EXTENSAO: Readonly<Record<TipoImagem, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * INFRAESTRUTURA: implementa a porta ArmazenadorFotos gravando em disco.
 * Atributo `foto : String` de E-OCORRÊNCIA = endereço público da foto (/fotos/<nome>).
 *
 * O nome do arquivo é um UUID gerado aqui (nunca o nome enviado pelo cliente).
 * No Docker, a pasta fica num volume (`fotos_data`) para sobreviver a reinícios.
 */
export class DiscoArmazenadorFotos extends ArmazenadorFotos {
  constructor(
    private readonly diretorio: string,
    private readonly urlBase = '/fotos',
  ) {
    super();
  }

  async salvar(foto: FotoRecebida): Promise<string> {
    await mkdir(this.diretorio, { recursive: true });
    const nome = `${randomUUID()}.${EXTENSAO[foto.tipo]}`;
    await writeFile(join(this.diretorio, nome), foto.conteudo, { flag: 'wx' });
    return `${this.urlBase}/${nome}`;
  }
}
