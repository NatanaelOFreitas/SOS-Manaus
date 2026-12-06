/**
 * ENTIDADE E-OCORRÊNCIA no painel (Diagrama de Classes de Entidades).
 *
 * Tipos e rótulos da ocorrência como a prefeitura a recebe (SD12 / SD14) e as
 * cores do Diagrama de Estados – Ocorrência, as mesmas do app Android.
 */

export type Categoria = 'BURACO' | 'ILUMINACAO' | 'LIXO' | 'ALAGAMENTO' | 'AGUA_ESGOTO' | 'SEGURANCA' | 'OUTROS';

/** Diagrama de Estados – Ocorrência: RC Recebido, EA Em análise, ED Em atendimento, RS Resolvido, RU Recusado. */
export type StatusOcorrencia = 'RC' | 'EA' | 'ED' | 'RS' | 'RU';

export const CATEGORIAS: Categoria[] = ['BURACO', 'ILUMINACAO', 'LIXO', 'ALAGAMENTO', 'AGUA_ESGOTO', 'SEGURANCA', 'OUTROS'];
export const STATUS: StatusOcorrencia[] = ['RC', 'EA', 'ED', 'RS', 'RU'];

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  BURACO: 'Buraco',
  ILUMINACAO: 'Iluminação',
  LIXO: 'Lixo',
  ALAGAMENTO: 'Alagamento',
  AGUA_ESGOTO: 'Água e esgoto',
  SEGURANCA: 'Segurança',
  OUTROS: 'Outros',
};

export const ROTULO_STATUS: Record<StatusOcorrencia, string> = {
  RC: 'Recebido',
  EA: 'Em análise',
  ED: 'Em atendimento',
  RS: 'Resolvido',
  RU: 'Recusado',
};

/** Cores do selo de status, iguais às do app (VisualOcorrencia.kt). */
export const COR_STATUS: Record<StatusOcorrencia, { texto: string; fundo: string }> = {
  RC: { texto: '#1A6FA8', fundo: '#E3F0FA' },
  EA: { texto: '#B26A00', fundo: '#FFF3DC' },
  ED: { texto: '#5B4BB7', fundo: '#ECE9FB' },
  RS: { texto: '#155E4B', fundo: '#E3EFEA' },
  RU: { texto: '#C62828', fundo: '#FDECEA' },
};

/** Atributo `local` de E-OCORRÊNCIA. */
export interface Local {
  latitude: number;
  longitude: number;
  endereco?: string | null;
  bairro?: string | null;
}

/** Registro da linha do tempo (tabela historico_status: associação E-GESTOR — E-OCORRÊNCIA). */
export interface RegistroHistorico {
  status: StatusOcorrencia;
  rotuloStatus: string;
  observacao: string | null;
  autorId: string | null;
  criadoEm: string;
}

/** E-AVALIAÇÃO (SD06): resposta do cidadão a "O problema foi realmente resolvido?". */
export interface Avaliacao {
  satisfacao: boolean;
  comentario: string | null;
  criadoEm: string;
}

/** Visão da prefeitura (SD12, SD14): a API devolve a ocorrência completa. */
export interface OcorrenciaPrefeitura {
  id: string;
  protocolo: string;
  foto: string;
  local: Local;
  categoria: Categoria;
  rotuloCategoria: string;
  descricao: string;
  status: StatusOcorrencia;
  rotuloStatus: string;
  criadoEm: string;
  atualizadoEm: string;
  observacaoInterna: string | null;
  /** SD09 / SD13: linha do tempo com cada mudança de status. */
  historico?: RegistroHistorico[];
  /** SD06: avaliação do cidadão, quando houver. */
  avaliacao?: Avaliacao | null;
}

/** SD15 1.1.1 acessarPainelPrincipal(): totais e ocorrências recentes. */
export interface PainelPrincipal {
  total: number;
  porStatus: Record<StatusOcorrencia, number>;
  porCategoria: Record<Categoria, number>;
  recentes: OcorrenciaPrefeitura[];
}

/**
 * Diagrama de Estados – Ocorrência: as setas que o Gestor Público pode seguir (SD13).
 *   RC → EA  "Analisar queixa"
 *   EA → ED  "Avaliar [informações válidas == True]"
 *   EA → RU  "Avaliar [informações válidas == False]"
 *   ED → RS  "Concluir"
 *   RS e RU são finais. A API aplica a mesma regra (409 TRANSICAO_STATUS_INVALIDA).
 */
export const TRANSICOES: Record<StatusOcorrencia, StatusOcorrencia[]> = {
  RC: ['EA'],
  EA: ['ED', 'RU'],
  ED: ['RS'],
  RS: [],
  RU: [],
};

/** Nome de cada seta do diagrama, mostrado no botão de mudança de status. */
export const ACAO_TRANSICAO: Record<StatusOcorrencia, { acao: string; explicacao: string }> = {
  RC: { acao: 'Recebido', explicacao: '' },
  EA: { acao: 'Analisar queixa', explicacao: 'A prefeitura começou a analisar o problema.' },
  ED: { acao: 'Informações válidas: atender', explicacao: 'A queixa procede e uma equipe vai atender.' },
  RU: { acao: 'Informações inválidas: recusar', explicacao: 'A queixa não procede (falsa, fora da área, duplicada...).' },
  RS: { acao: 'Concluir', explicacao: 'O serviço foi feito. O cidadão poderá avaliar a resolução.' },
};

export function ehStatusFinal(status: StatusOcorrencia): boolean {
  return TRANSICOES[status].length === 0;
}

/** Caminho feliz do diagrama, usado para desenhar a linha do tempo. */
export const CAMINHO_FELIZ: StatusOcorrencia[] = ['RC', 'EA', 'ED', 'RS'];

/** Centro de Manaus (Teatro Amazonas), usado quando não há ocorrência para centralizar o mapa. */
export const CENTRO_DE_MANAUS = { latitude: -3.119, longitude: -60.0217 };

/** Filtros do SD12 (RN07) que o administrador usa para localizar a ocorrência antes do SD16. */
export interface FiltrosOcorrencia {
  categoria?: Categoria;
  status?: StatusOcorrencia;
  bairro?: string;
}

/** Protocolo no formato SOS-AAAA-NNNNN (o "#" é opcional). */
export function pareceProtocolo(texto: string): boolean {
  return /^#?SOS-\d{4}-\d{5,}$/i.test(texto.trim());
}

/** "Rua X, Centro" — o que houver do endereço. */
export function enderecoResumido(local: Local): string {
  return [local.endereco, local.bairro].filter(Boolean).join(' · ') || `${local.latitude.toFixed(5)}, ${local.longitude.toFixed(5)}`;
}
