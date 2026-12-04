import { sign, verify, SignOptions } from 'jsonwebtoken';
import { DadosToken, EmissorToken } from '../controle/portas/emissor-token';
import { SessaoInvalidaErro } from '../entidade/erros';
import { Perfil } from '../entidade/perfil';

/**
 * INFRAESTRUTURA: implementa a porta EmissorToken com JWT assinado (HS256).
 * SD01 1.1.2 acesso(): o token é a "chave" da sessão aberta no login.
 */
export class JwtEmissorToken extends EmissorToken {
  constructor(
    private readonly segredo: string,
    private readonly validade: SignOptions['expiresIn'] = '7d',
  ) {
    super();
  }

  /** SD01 1.1.2: assina a sessão com validade. */
  async emitir(dados: DadosToken): Promise<string> {
    return sign({ sub: dados.sub, perfil: dados.perfil }, this.segredo, {
      algorithm: 'HS256',
      expiresIn: this.validade,
    });
  }

  /** Confere assinatura e expiração antes de o C-USUÁRIO identificar a conta. */
  async verificar(token: string): Promise<DadosToken> {
    let dados: unknown;
    try {
      dados = verify(token, this.segredo, { algorithms: ['HS256'] });
    } catch {
      throw new SessaoInvalidaErro();
    }
    if (
      typeof dados === 'object' && dados !== null &&
      'exp' in dados && 'sub' in dados && typeof dados.sub === 'string' && dados.sub &&
      'perfil' in dados && Object.values(Perfil).includes(dados.perfil as Perfil)
    ) {
      return { sub: dados.sub, perfil: dados.perfil as Perfil };
    }
    throw new SessaoInvalidaErro();
  }
}
