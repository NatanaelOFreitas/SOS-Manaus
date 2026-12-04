import { Administrador } from './administrador';
import { Cidadao } from './cidadao';
import { Gestor } from './gestor';
import { Perfil } from './perfil';
import { DadosUsuario, Usuario } from './usuario';

/**
 * Diagrama de Classes de Entidades: generalização E-USUÁRIO → E-CIDADÃO,
 * E-GESTOR e E-ADMINISTRADOR.
 *
 * O banco guarda todas as contas numa única tabela (coluna `perfil`); esta
 * função recria a especialização certa a partir do tipoUsuario gravado.
 */
export function reconstituirUsuario(dados: DadosUsuario): Usuario {
  switch (dados.perfil) {
    case Perfil.CIDADAO:
      return new Cidadao(dados);
    case Perfil.GESTOR:
      return new Gestor(dados);
    case Perfil.ADMINISTRADOR:
      return new Administrador(dados);
  }
}
