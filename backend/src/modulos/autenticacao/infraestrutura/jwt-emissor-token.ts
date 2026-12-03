import { sign, verify, SignOptions } from 'jsonwebtoken';
import { DadosToken, EmissorToken } from '../controle/portas/emissor-token';
import { SessaoInvalidaErro } from '../entidade/erros';

/** INFRAESTRUTURA: implementa a porta EmissorToken com JWT assinado (HS256). */
export class JwtEmissorToken extends EmissorToken {
  constructor(
    private readonly segredo: string,
    private readonly validade: SignOptions['expiresIn'] = '7d',
  ) {
    super();
  }

  /** UC01: assina a sessão com validade. */
  async emitir(dados: DadosToken): Promise<string> {
    return sign(dados, this.segredo, { algorithm: 'HS256', expiresIn: this.validade });
  }

  /** UC01/UC02: valida assinatura e expiração antes de identificar a conta. */
  verificar(token: string): string {
    try {
      const dados = verify(token, this.segredo, { algorithms: ['HS256'] });
      if (typeof dados === 'object' && dados.exp && typeof dados.sub === 'string' && dados.sub) {
        return dados.sub;
      }
    } catch {
      throw new SessaoInvalidaErro();
    }
    throw new SessaoInvalidaErro();
  }
}
