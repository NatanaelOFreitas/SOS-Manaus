import { Perfil } from './perfil';
import { DadosUsuario, Usuario } from './usuario';
import type { NovoUsuario } from './usuario.repositorio';

export interface DadosRegistroAdministrador {
  nome: string;
  email: string;
  senhaHash: string;
}

/**
 * ENTIDADE E-ADMINISTRADOR (Diagrama de Classes de Entidades), especialização de E-USUÁRIO.
 *
 * Operação: registrarContaAdministrador() (SD17).
 */
export class Administrador extends Usuario {
  constructor(dados: DadosUsuario) {
    super({ ...dados, perfil: Perfil.ADMINISTRADOR, telefone: null });
  }

  /**
   * SD17 1.1.1.1.2.1: registrarContaAdministrador(login, senha, tipoUsuario).
   * Monta os dados da nova conta já com tipoUsuario = ADMINISTRADOR.
   */
  static registrarContaAdministrador(dados: DadosRegistroAdministrador): NovoUsuario {
    return {
      nome: dados.nome.trim(),
      email: dados.email.trim().toLowerCase(),
      senhaHash: dados.senhaHash,
      perfil: Perfil.ADMINISTRADOR,
    };
  }
}
