/**
 * Atributo `status` de E-OCORRÊNCIA, conforme o Diagrama de Estados – Ocorrência.
 *
 *   ● ──/ Enviar ocorrência──▶ Recebido (RC) ──Analisar queixa──▶ Em Análise (EA) ──Avaliar──▶ ◇
 *        ◇ ──[informações válidas == True]──▶  Em Atendimento (ED) ──Concluir──▶ Resolvido (RS) ──▶ ◉
 *        ◇ ──[informações válidas == False]─▶ Recusado (RU) ──▶ ◉
 *
 * Os códigos (RC, EA, ED, RS, RU) são os mesmos do `entry / STATUS = ...` de cada estado.
 */
export enum StatusOcorrencia {
  RECEBIDO = 'RC',
  EM_ANALISE = 'EA',
  EM_ATENDIMENTO = 'ED',
  RESOLVIDO = 'RS',
  RECUSADO = 'RU',
}

export const ROTULO_STATUS: Readonly<Record<StatusOcorrencia, string>> = {
  [StatusOcorrencia.RECEBIDO]: 'Recebido',
  [StatusOcorrencia.EM_ANALISE]: 'Em análise',
  [StatusOcorrencia.EM_ATENDIMENTO]: 'Em atendimento',
  [StatusOcorrencia.RESOLVIDO]: 'Resolvido',
  [StatusOcorrencia.RECUSADO]: 'Recusado',
};

/**
 * Transições permitidas, uma a uma, do Diagrama de Estados – Ocorrência:
 * - RC → EA  (Analisar queixa)
 * - EA → ED  (Avaliar [informações válidas == True])
 * - EA → RU  (Avaliar [informações válidas == False])
 * - ED → RS  (Concluir)
 * - RS e RU levam ao estado final: não têm saída.
 */
export const TRANSICOES_PERMITIDAS: Readonly<Record<StatusOcorrencia, readonly StatusOcorrencia[]>> = {
  [StatusOcorrencia.RECEBIDO]: [StatusOcorrencia.EM_ANALISE],
  [StatusOcorrencia.EM_ANALISE]: [StatusOcorrencia.EM_ATENDIMENTO, StatusOcorrencia.RECUSADO],
  [StatusOcorrencia.EM_ATENDIMENTO]: [StatusOcorrencia.RESOLVIDO],
  [StatusOcorrencia.RESOLVIDO]: [],
  [StatusOcorrencia.RECUSADO]: [],
};

/** Estados que levam ao estado final do diagrama (sem transições de saída). */
export function ehStatusFinal(status: StatusOcorrencia): boolean {
  return TRANSICOES_PERMITIDAS[status].length === 0;
}

export function ehStatus(valor: unknown): valor is StatusOcorrencia {
  return typeof valor === 'string' && (Object.values(StatusOcorrencia) as string[]).includes(valor);
}
