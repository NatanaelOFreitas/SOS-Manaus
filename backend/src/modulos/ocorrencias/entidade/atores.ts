import { Perfil } from '../../usuarios/entidade/perfil';
import { AcessoOcorrenciaNegadoErro } from './erros';

/** Quem está pedindo a operação (vem da sessão aberta no SD01). */
export interface Ator {
  id: string;
  perfil: Perfil;
}

/**
 * Regras de quem pode executar cada caso de uso de ocorrência, conforme os
 * atores do Diagrama de Casos de Uso e de cada diagrama de sequência.
 */

/** SD05, SD08 e SD09: ator Cidadão (usuário do app). */
export function garantirCidadao(ator: Ator): void {
  if (ator.perfil !== Perfil.CIDADAO) {
    throw new AcessoOcorrenciaNegadoErro('Apenas cidadãos podem realizar esta operação.');
  }
}

/** SD13: ator Gestor Público (é ele quem muda o status da ocorrência). */
export function garantirGestor(ator: Ator): void {
  if (ator.perfil !== Perfil.GESTOR) {
    throw new AcessoOcorrenciaNegadoErro('Apenas gestores públicos podem atualizar ocorrências.');
  }
}

/**
 * SD12, SD14 e SD15: ator Gestor Público. O Administrador também consulta,
 * porque precisa localizar a ocorrência antes de removê-la (SD16).
 */
export function garantirPrefeitura(ator: Ator): void {
  if (ator.perfil !== Perfil.GESTOR && ator.perfil !== Perfil.ADMINISTRADOR) {
    throw new AcessoOcorrenciaNegadoErro('Apenas a prefeitura pode consultar estas ocorrências.');
  }
}

/** SD16: ator Administrador. */
export function garantirAdministrador(ator: Ator): void {
  if (ator.perfil !== Perfil.ADMINISTRADOR) {
    throw new AcessoOcorrenciaNegadoErro('Apenas administradores podem remover ocorrências.');
  }
}
