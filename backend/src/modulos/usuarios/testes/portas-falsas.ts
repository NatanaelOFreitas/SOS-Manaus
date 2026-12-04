import { CifradorSenha } from '../controle/portas/cifrador-senha';
import { DadosToken, EmissorToken } from '../controle/portas/emissor-token';
import { SessaoInvalidaErro } from '../entidade/erros';

/** Cifrador falso e determinístico: o "hash" de X é "hash:X". */
export class CifradorFalso extends CifradorSenha {
  comparacoes = 0;

  async cifrar(senha: string) {
    return `hash:${senha}`;
  }

  async comparar(senha: string, hash: string) {
    this.comparacoes++;
    return hash === `hash:${senha}`;
  }
}

/** Emissor falso: o token de um usuário é "token:<id>:<perfil>". */
export class EmissorFalso extends EmissorToken {
  ultimo?: DadosToken;

  async emitir(dados: DadosToken) {
    this.ultimo = dados;
    return `token:${dados.sub}:${dados.perfil}`;
  }

  async verificar(token: string): Promise<DadosToken> {
    const [prefixo, sub, perfil] = token.split(':');
    if (prefixo !== 'token' || !sub) throw new SessaoInvalidaErro();
    return { sub, perfil: perfil as DadosToken['perfil'] };
  }
}
