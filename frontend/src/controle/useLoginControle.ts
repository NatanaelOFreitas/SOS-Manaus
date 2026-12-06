import { FormEvent, useState } from 'react';
import { Credenciais, ErrosCredenciais, semErros, validarCredenciais } from '../entidade/Usuario';
import { ErroApi, login } from '../fronteira/api/ClienteApi';
import { useSessao } from './SessaoControle';

/**
 * CONTROLE da tela de login do painel (SD01 – Login, VCP01).
 *
 * 1      acesso(login, senha)                 ← a tela chama `entrar`
 * 1.1    inserirDadosLogin(login, senha)      → POST /auth/login (canal PAINEL_PREFEITURA)
 * 1.1.2  acesso()                             → abre a sessão e o App leva à tela do perfil
 * 1.1.3  acessoNegado(...)                    → mensagem de erro; se a conta for de CIDADÃO,
 *                                               a tela mostra o aviso "use o aplicativo".
 */
export function useLoginControle() {
  const sessao = useSessao();
  const [credenciais, setCredenciais] = useState<Credenciais>({ email: '', senha: '' });
  const [erros, setErros] = useState<ErrosCredenciais>({});
  const [erro, setErro] = useState<string | null>(null);
  /** 1.1.3 para conta de cidadão: a mensagem da API mandando usar o app. */
  const [recusaCidadao, setRecusaCidadao] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const alterar = (campo: keyof Credenciais, valor: string) => {
    setCredenciais((c) => ({ ...c, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
    setErro(null);
  };

  async function entrar(evento?: FormEvent) {
    evento?.preventDefault();
    const encontrados = validarCredenciais(credenciais);
    setErros(encontrados);
    if (!semErros(encontrados)) return;

    setEnviando(true);
    setErro(null);
    sessao.limparAviso();
    try {
      sessao.abrir(await login(credenciais.email, credenciais.senha)); // 1.1.2 acesso()
    } catch (e) {
      if (e instanceof ErroApi && e.codigo === 'CANAL_NAO_PERMITIDO') {
        // Só a conta de cidadão é recusada por canal no painel.
        setRecusaCidadao(e.message);
      } else {
        setErro(e instanceof ErroApi ? e.message : 'Não foi possível entrar. Tente novamente.');
      }
    } finally {
      setEnviando(false);
    }
  }

  return {
    credenciais,
    erros,
    erro: erro ?? sessao.aviso,
    recusaCidadao,
    fecharRecusa: () => setRecusaCidadao(null),
    enviando,
    alterar,
    entrar,
  };
}
