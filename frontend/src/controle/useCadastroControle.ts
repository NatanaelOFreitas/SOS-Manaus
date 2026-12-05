import { FormEvent, useState } from 'react';
import { ErrosNovaConta, NovaConta, Perfil, semErros, validarNovaConta } from '../entidade/Usuario';
import { cadastrarNoPainel, ErroApi } from '../fronteira/api/ClienteApi';
import { useSessao } from './SessaoControle';

/**
 * CONTROLE da tela de cadastro do painel.
 *
 * A pessoa primeiro diz quem é:
 *  - CIDADÃO → recusado na hora: o cadastro do cidadão é o UC04 (SD04), feito pelo app;
 *  - GESTOR  → recusado: o gestor é cadastrado por um administrador (UC02 / SD02);
 *  - ADMINISTRADOR → UC17 (SD17) com o código de acesso da prefeitura:
 *      1     inserirCadastroAdministrador(login, senha, tipoUsuario)  → POST /auth/cadastro-painel
 *      1.1.1.1.1   bloqueiaContaRepetida()  → erro "e-mail já cadastrado"
 *      1.1.1.1.2.2 cadastroRealizado()      → a API já devolve a sessão e o App abre o painel do administrador.
 */
export function useCadastroControle() {
  const sessao = useSessao();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [conta, setConta] = useState<NovaConta>({ nome: '', email: '', senha: '', confirmacaoSenha: '' });
  const [codigoAcesso, setCodigoAcesso] = useState('');
  const [erros, setErros] = useState<ErrosNovaConta & { codigoAcesso?: string }>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const alterar = (campo: keyof NovaConta, valor: string) => {
    setConta((c) => ({ ...c, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
    setErro(null);
  };

  const alterarCodigo = (valor: string) => {
    setCodigoAcesso(valor);
    setErros((e) => ({ ...e, codigoAcesso: undefined }));
    setErro(null);
  };

  const escolherPerfil = (novo: Perfil | null) => {
    setPerfil(novo);
    setErro(null);
  };

  async function cadastrar(evento?: FormEvent) {
    evento?.preventDefault();
    if (perfil !== 'ADMINISTRADOR') return; // cidadão e gestor já foram recusados na tela
    const encontrados: ErrosNovaConta & { codigoAcesso?: string } = validarNovaConta(conta);
    if (!codigoAcesso.trim()) encontrados.codigoAcesso = 'Informe o código de acesso da prefeitura.';
    setErros(encontrados);
    if (!semErros(encontrados)) return;

    setEnviando(true);
    setErro(null);
    try {
      const aberta = await cadastrarNoPainel({
        nome: conta.nome.trim(),
        email: conta.email.trim(),
        senha: conta.senha,
        perfil,
        codigoAcesso: codigoAcesso.trim(),
      });
      sessao.abrir(aberta); // cadastroRealizado() + acesso(): vai direto para o painel do administrador
    } catch (e) {
      if (e instanceof ErroApi && e.codigo === 'EMAIL_JA_CADASTRADO') setErros((x) => ({ ...x, email: e.message }));
      else if (e instanceof ErroApi && e.codigo === 'CODIGO_CADASTRO_INVALIDO') setErros((x) => ({ ...x, codigoAcesso: e.message }));
      else setErro(e instanceof ErroApi ? e.message : 'Não foi possível concluir o cadastro.');
    } finally {
      setEnviando(false);
    }
  }

  return { perfil, escolherPerfil, conta, alterar, codigoAcesso, alterarCodigo, erros, erro, enviando, cadastrar };
}
