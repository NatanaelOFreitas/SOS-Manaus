import { ArmazenadorFotos, FotoRecebida } from '../controle/portas/armazenador-fotos';

/** Armazenador falso: guarda as fotos em memória e devolve um endereço previsível. */
export class ArmazenadorFotosFalso extends ArmazenadorFotos {
  readonly salvas: FotoRecebida[] = [];

  async salvar(foto: FotoRecebida): Promise<string> {
    this.salvas.push(foto);
    return `/fotos/teste-${this.salvas.length}.jpg`;
  }
}

/** Uma "foto" mínima em JPEG: só os bytes de assinatura que a fronteira confere. */
export const JPEG_MINIMO = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

/** A mesma foto como data URL, do jeito que o app envia. */
export const FOTO_DATA_URL = `data:image/jpeg;base64,${JPEG_MINIMO.toString('base64')}`;
