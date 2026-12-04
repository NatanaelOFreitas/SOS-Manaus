import { Perfil } from './perfil';
import { DadosUsuario, Usuario } from './usuario';
import type { NovoUsuario } from './usuario.repositorio';

export interface DadosRegistroGestor {
  nome: string;
  email: string;
  senhaHash: string;
}

/**
 * ENTIDADE E-GESTOR (Diagrama de Classes de Entidades), especialização de E-USUÁRIO.
 *
 * Operação: registrarContaGestor() (SD02). Não tem telefone: no diagrama
 * esse atributo pertence só a E-CIDADÃO.
 */
export class Gestor extends Usuario {
  constructor(dados: DadosUsuario) {
    super({ ...dados, perfil: Perfil.GESTOR, telefone: null });
  }

  /**
   * SD02 1.1.1.1.2.1: registrarContaGestor().
   * Monta os dados da nova conta já com tipoUsuario = GESTOR.
   */
  static registrarContaGestor(dados: DadosRegistroGestor): NovoUsuario {
    return {
      nome: dados.nome.trim(),
      email: dados.email.trim().toLowerCase(),
      senhaHash: dados.senhaHash,
      perfil: Perfil.GESTOR,
    };
  }
}
