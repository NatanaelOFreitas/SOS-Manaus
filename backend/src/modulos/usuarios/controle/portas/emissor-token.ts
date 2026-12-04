import { Perfil } from '../../entidade/perfil';

export interface DadosToken {
  sub: string;
  perfil: Perfil;
}

/**
 * Porta usada pelo C-USUÁRIO para abrir e conferir sessões.
 *
 * SD01 1.1.2 acesso(): depois do login, o sistema entrega um token de sessão.
 * Os demais diagramas (SD02, SD03, SD07, SD17) exigem um usuário já logado,
 * identificado por esse token. O controle não sabe que é JWT; a implementação
 * está em `infraestrutura/jwt-emissor-token.ts`.
 */
export abstract class EmissorToken {
  abstract emitir(dados: DadosToken): Promise<string>;

  /** Confere assinatura e validade. Lança SessaoInvalidaErro se o token não for aceito. */
  abstract verificar(token: string): Promise<DadosToken>;
}
