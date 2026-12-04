import { TelefoneInvalidoErro } from './erros';
import { Perfil } from './perfil';
import { DadosUsuario, Usuario, UsuarioPublico } from './usuario';
import type { NovoUsuario } from './usuario.repositorio';

export interface DadosRegistroCidadao {
  nome: string;
  email: string;
  senhaHash: string;
  telefone?: string | null;
}

/**
 * ENTIDADE E-CIDADÃO (Diagrama de Classes de Entidades), especialização de E-USUÁRIO.
 *
 * Atributo próprio: telefone.
 * Operações: registrarContaCidadao() (SD04) e editarInformacao() (SD07).
 */
export class Cidadao extends Usuario {
  constructor(dados: DadosUsuario) {
    super({ ...dados, perfil: Perfil.CIDADAO, telefone: dados.telefone ?? null });
  }

  /** Atributo `telefone` de E-CIDADÃO. */
  get telefone(): string | null {
    return this.dados.telefone ?? null;
  }

  /**
   * SD04 1.1.1.1.2.1: registrarContaCidadao().
   * Monta os dados da nova conta já com tipoUsuario = CIDADAO.
   */
  static registrarContaCidadao(dados: DadosRegistroCidadao): NovoUsuario {
    return {
      nome: dados.nome.trim(),
      email: dados.email.trim().toLowerCase(),
      senhaHash: dados.senhaHash,
      perfil: Perfil.CIDADAO,
      telefone: Cidadao.normalizarTelefone(dados.telefone),
    };
  }

  /**
   * SD07 1.1.1.1: editarInformacao(telefone).
   * `null` apaga o telefone; um texto precisa ter de 10 a 13 dígitos (DDD + número).
   */
  editarInformacao(telefone: string | null): void {
    this.dados.telefone = Cidadao.normalizarTelefone(telefone);
  }

  /** Regra de E-CIDADÃO para o atributo telefone: guarda só os dígitos. */
  private static normalizarTelefone(telefone: string | null | undefined): string | null {
    if (telefone == null || telefone.trim() === '') return null;
    const digitos = telefone.replace(/\D/g, '');
    if (digitos.length < 10 || digitos.length > 13) throw new TelefoneInvalidoErro();
    return digitos;
  }

  /** A visão pública do cidadão inclui o telefone, quando houver. */
  paraPublico(): UsuarioPublico {
    return { ...super.paraPublico(), ...(this.telefone ? { telefone: this.telefone } : {}) };
  }
}
