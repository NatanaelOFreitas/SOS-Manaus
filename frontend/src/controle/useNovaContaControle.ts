import { FormEvent, useState } from 'react';
import { ErrosNovaConta, NovaConta, semErros, UsuarioPublico, validarNovaConta } from '../entidade/Usuario';
import { cadastrarAdministrador, cadastrarGestor, ErroApi } from '../fronteira/api/ClienteApi';

/**
 * CONTROLE do formulário "Novo gestor" / "Novo administrador" do painel do administrador.
 *
 * UC02 – SD02: 1 inserirCadastroGestor(login, senha, tipoUsuario)         → POST /gestores
 * UC17 – SD17: 1 inserirCadastroAdministrador(login, senha, tipoUsuario)  → POST /administradores
 *   1.1.1.1.1   bloqueiaContaRepetida()   → erro no campo e-mail
 *   1.1.1.1.2.2 cadastroRealizado()       → mensagemCadastroRealizado("cadastro realizado com sucesso")
 *
 * O tipoUsuario não é escolhido no formulário: vem do botão que abriu o formulário (e da rota da API).
 */
export function useNovaContaControle(tipo: 'GESTOR' | 'ADMINISTRADOR', aoConcluir: (usuario: UsuarioPublico, mensagem: string) => void) {
  const [conta, setConta] = useState<NovaConta>({ nome: '', email: '', senha: '', confirmacaoSenha: '' });
  const [erros, setErros] = useState<ErrosNovaConta>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const alterar = (campo: keyof NovaConta, valor: string) => {
    setConta((c) => ({ ...c, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
    setErro(null);
  };

  async function cadastrar(evento?: FormEvent) {
    evento?.preventDefault();
    const encontrados = validarNovaConta(conta);
    setErros(encontrados);
    if (!semErros(encontrados)) return;

    setEnviando(true);
    setErro(null);
    try {
      const dados = { nome: conta.nome.trim(), email: conta.email.trim(), senha: conta.senha };
      const resposta = tipo === 'GESTOR' ? await cadastrarGestor(dados) : await cadastrarAdministrador(dados);
      aoConcluir(resposta.usuario, resposta.message ?? 'Cadastro realizado com sucesso.');
    } catch (e) {
      if (e instanceof ErroApi && e.codigo === 'EMAIL_JA_CADASTRADO') setErros((x) => ({ ...x, email: e.message }));
      else setErro(e instanceof ErroApi ? e.message : 'Não foi possível concluir o cadastro.');
    } finally {
      setEnviando(false);
    }
  }

  return { conta, alterar, erros, erro, enviando, cadastrar };
}
