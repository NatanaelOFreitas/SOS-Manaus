import { FotoRecebida, TipoImagem } from '../controle/portas/armazenador-fotos';
import { Categoria, ehCategoria } from '../entidade/categoria';
import { FiltrosOcorrencia } from '../entidade/ocorrencia.repositorio';
import { ehStatus, StatusOcorrencia } from '../entidade/status';

/**
 * FRONTEIRA: leitura e validação do FORMATO dos dados das rotas de ocorrência.
 * Regras de negócio (duplicidade, transições de status, RN02) ficam na entidade.
 */

/** Tamanho máximo da foto já decodificada. */
export const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;

/** Assinaturas (primeiros bytes) de cada formato aceito: o tipo declarado precisa bater com o conteúdo. */
function tipoPeloConteudo(conteudo: Buffer): TipoImagem | null {
  if (conteudo.length >= 3 && conteudo[0] === 0xff && conteudo[1] === 0xd8 && conteudo[2] === 0xff) return 'image/jpeg';
  if (conteudo.length >= 8 && conteudo.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (conteudo.length >= 12 && conteudo.toString('ascii', 0, 4) === 'RIFF' && conteudo.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Atributo `foto` (SD08): chega como data URL ("data:image/jpeg;base64,....").
 * Devolve a foto decodificada ou null se o formato, o tipo ou o tamanho forem inválidos.
 */
export function lerFoto(valor: unknown): FotoRecebida | null {
  if (typeof valor !== 'string') return null;
  const partes = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(valor);
  if (!partes) return null;
  const conteudo = Buffer.from(partes[2], 'base64');
  if (conteudo.length === 0 || conteudo.length > TAMANHO_MAXIMO_FOTO) return null;
  const tipo = tipoPeloConteudo(conteudo);
  return tipo === partes[1] ? { conteudo, tipo } : null;
}

/** Lê um número (do JSON ou da query string). */
export function lerNumero(valor: unknown): number | null {
  const numero = typeof valor === 'number' ? valor : typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : NaN;
  return Number.isFinite(numero) ? numero : null;
}

/** Texto opcional: undefined se ausente, null se inválido. */
export function lerTextoOpcional(valor: unknown, maximo: number): string | undefined | null {
  if (valor === undefined || valor === null) return undefined;
  if (typeof valor !== 'string' || valor.length > maximo) return null;
  return valor;
}

/** Lê o corpo JSON aceitando apenas os campos listados. */
export function lerCorpo(corpo: unknown, camposPermitidos: readonly string[]): Record<string, unknown> | null {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return null;
  if (Object.keys(corpo).some((campo) => !camposPermitidos.includes(campo))) return null;
  return corpo as Record<string, unknown>;
}

/**
 * SD12 / RN07: filtros da query string da lista da prefeitura:
 * ?categoria=BURACO&status=EA&bairro=Centro&latitude=-3.1&longitude=-60.02&raio=500&limite=20&pagina=2
 */
export function lerFiltros(query: Record<string, unknown>): FiltrosOcorrencia | null {
  const filtros: FiltrosOcorrencia = {};

  if (query.categoria !== undefined) {
    if (!ehCategoria(query.categoria)) return null;
    filtros.categoria = query.categoria as Categoria;
  }
  if (query.status !== undefined) {
    if (!ehStatus(query.status)) return null;
    filtros.status = query.status as StatusOcorrencia;
  }
  if (query.bairro !== undefined) {
    if (typeof query.bairro !== 'string' || !query.bairro.trim()) return null;
    filtros.bairro = query.bairro.trim();
  }
  if (query.latitude !== undefined || query.longitude !== undefined || query.raio !== undefined) {
    const latitude = lerNumero(query.latitude);
    const longitude = lerNumero(query.longitude);
    const raio = lerNumero(query.raio ?? '1000');
    if (latitude === null || longitude === null || raio === null || raio <= 0 || raio > 50_000) return null;
    filtros.perto = { latitude, longitude, raioMetros: raio };
  }

  const limite = query.limite === undefined ? 20 : lerNumero(query.limite);
  const pagina = query.pagina === undefined ? 1 : lerNumero(query.pagina);
  if (limite === null || pagina === null || !Number.isInteger(limite) || !Number.isInteger(pagina) || limite < 1 || limite > 100 || pagina < 1) {
    return null;
  }
  filtros.limite = limite;
  filtros.deslocamento = (pagina - 1) * limite;
  return filtros;
}
