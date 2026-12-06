import { useLoginControle } from '../../controle/useLoginControle';
import { Alerta, Botao, Campo, Modal } from '../componentes/Formulario';
import { LayoutAcesso } from './LayoutAcesso';
import { UseOAplicativo } from './UseOAplicativo';

/**
 * FRONTEIRA F-USUÁRIO – tela de login do painel (UC01 Login, SD01 / VCP01).
 *
 * 1 acesso(login, senha) → C-USUÁRIO (useLoginControle → POST /auth/login, canal PAINEL_PREFEITURA)
 * 1.1.2 acesso()          → o App abre a tela do perfil (administrador ou gestor)
 * 1.1.3 acessoNegado()    → mensagem de erro; para conta de cidadão, a janela "use o aplicativo".
 */
export function LoginTela({ irParaCadastro }: { irParaCadastro: () => void }) {
  const tela = useLoginControle();
  return (
    <LayoutAcesso>
      <h1 className="acesso__titulo">Entrar no painel</h1>
      <p className="acesso__subtitulo">Acesso para gestores públicos e administradores da prefeitura.</p>

      <form className="acesso__form" onSubmit={tela.entrar} noValidate>
        {tela.erro ? <Alerta>{tela.erro}</Alerta> : null}
        <Campo
          rotulo="E-mail"
          icone="email"
          type="email"
          autoComplete="username"
          placeholder="nome@manaus.am.gov.br"
          value={tela.credenciais.email}
          aoAlterar={(v) => tela.alterar('email', v)}
          erro={tela.erros.email}
        />
        <Campo
          rotulo="Senha"
          icone="cadeado"
          type="password"
          autoComplete="current-password"
          placeholder="Sua senha"
          value={tela.credenciais.senha}
          aoAlterar={(v) => tela.alterar('senha', v)}
          erro={tela.erros.senha}
        />
        <Botao type="submit" largo carregando={tela.enviando}>
          Entrar
        </Botao>
      </form>

      <p className="acesso__troca">
        Ainda não tem acesso?{' '}
        <button type="button" className="link-botao" onClick={irParaCadastro}>
          Cadastre-se
        </button>
      </p>

      {tela.recusaCidadao ? (
        <Modal titulo="Cidadão, use o aplicativo" aoFechar={tela.fecharRecusa} largura={480}>
          <UseOAplicativo mensagem={tela.recusaCidadao} aoVoltar={tela.fecharRecusa} rotuloVoltar="Entendi" comTitulo={false} />
        </Modal>
      ) : null}
    </LayoutAcesso>
  );
}
