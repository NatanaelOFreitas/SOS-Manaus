import { useCadastroControle } from '../../controle/useCadastroControle';
import { Perfil } from '../../entidade/Usuario';
import { Alerta, Botao, Campo } from '../componentes/Formulario';
import { Icone, NomeIcone } from '../componentes/Icone';
import { LayoutAcesso } from './LayoutAcesso';
import { UseOAplicativo } from './UseOAplicativo';

const TIPOS: { perfil: Perfil; titulo: string; descricao: string; icone: NomeIcone; tom: string }[] = [
  { perfil: 'CIDADAO', titulo: 'Sou cidadão', descricao: 'Quero registrar e acompanhar problemas da cidade.', icone: 'celular', tom: 'azul' },
  { perfil: 'GESTOR', titulo: 'Sou gestor público', descricao: 'Trato as ocorrências na minha secretaria.', icone: 'maleta', tom: 'verde' },
  { perfil: 'ADMINISTRADOR', titulo: 'Sou administrador', descricao: 'Gerencio contas e ocorrências do sistema.', icone: 'escudo', tom: 'roxo' },
];

/**
 * FRONTEIRA – tela de cadastro do painel.
 *
 * Passo 1: quem é você?
 *   Cidadão       → recusado: o cadastro do cidadão é o UC04, feito pelo app (tela "use o aplicativo").
 *   Gestor        → recusado: o gestor é cadastrado por um administrador (UC02 / SD02).
 *   Administrador → passo 2: formulário do UC17 (SD17 1: inserirCadastroAdministrador(login, senha, tipoUsuario))
 *                   com o código de acesso da prefeitura. Ao concluir, entra direto no painel do administrador.
 */
export function CadastroTela({ irParaLogin }: { irParaLogin: () => void }) {
  const tela = useCadastroControle();
  const voltar = () => tela.escolherPerfil(null);

  return (
    <LayoutAcesso>
      {tela.perfil === null ? (
        <>
          <h1 className="acesso__titulo">Criar conta</h1>
          <p className="acesso__subtitulo">Para começar, diga qual é o seu tipo de acesso.</p>
          <div className="tipos-conta" role="list">
            {TIPOS.map((tipo) => (
              <button key={tipo.perfil} type="button" role="listitem" className="tipo-conta" onClick={() => tela.escolherPerfil(tipo.perfil)}>
                <span className={`icone-destaque icone-destaque--${tipo.tom}`}>
                  <Icone nome={tipo.icone} tamanho={22} />
                </span>
                <span>
                  <strong>{tipo.titulo}</strong>
                  <small>{tipo.descricao}</small>
                </span>
                <span className="tipo-conta__seta">
                  <Icone nome="avancar" />
                </span>
              </button>
            ))}
          </div>
        </>
      ) : tela.perfil === 'CIDADAO' ? (
        // Recusa do cidadão: o cadastro dele é no app (UC04).
        <UseOAplicativo aoVoltar={voltar} rotuloVoltar="Escolher outro tipo" />
      ) : tela.perfil === 'GESTOR' ? (
        // Recusa do gestor: quem cria a conta é o administrador (UC02 / SD02).
        <div className="use-app">
          <span className="use-app__celular" style={{ background: 'var(--verde-claro)', color: 'var(--verde)' }}>
            <Icone nome="maleta" tamanho={34} />
          </span>
          <div>
            <h2>A sua conta é criada pelo administrador</h2>
            <p style={{ marginTop: 8 }}>
              Gestores públicos não se cadastram sozinhos. Peça ao administrador do SOS Manaus para criar o seu acesso; você recebe o
              e-mail e a senha e entra pela tela de login.
            </p>
          </div>
          <div className="use-app__acoes">
            <Botao onClick={irParaLogin}>Já tenho acesso</Botao>
            <Botao variante="secundario" onClick={voltar}>
              Escolher outro tipo
            </Botao>
          </div>
        </div>
      ) : (
        <>
          <button type="button" className="voltar" onClick={voltar}>
            <Icone nome="voltar" tamanho={18} />
            Voltar
          </button>
          <h1 className="acesso__titulo">Cadastro de administrador</h1>
          <p className="acesso__subtitulo">Ao concluir, você entra direto no painel de administração.</p>
          <form className="acesso__form" onSubmit={tela.cadastrar} noValidate>
            {tela.erro ? <Alerta>{tela.erro}</Alerta> : null}
            <Campo
              rotulo="Nome completo"
              icone="pessoa"
              autoComplete="name"
              placeholder="Seu nome"
              value={tela.conta.nome}
              aoAlterar={(v) => tela.alterar('nome', v)}
              erro={tela.erros.nome}
            />
            <Campo
              rotulo="E-mail"
              icone="email"
              type="email"
              autoComplete="email"
              placeholder="nome@manaus.am.gov.br"
              value={tela.conta.email}
              aoAlterar={(v) => tela.alterar('email', v)}
              erro={tela.erros.email}
            />
            <div className="linha-dupla">
              <Campo
                rotulo="Senha"
                icone="cadeado"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 6 caracteres"
                value={tela.conta.senha}
                aoAlterar={(v) => tela.alterar('senha', v)}
                erro={tela.erros.senha}
              />
              <Campo
                rotulo="Confirmar senha"
                icone="cadeado"
                type="password"
                autoComplete="new-password"
                placeholder="Repita a senha"
                value={tela.conta.confirmacaoSenha}
                aoAlterar={(v) => tela.alterar('confirmacaoSenha', v)}
                erro={tela.erros.confirmacaoSenha}
              />
            </div>
            <Campo
              rotulo="Código de acesso da prefeitura"
              icone="chave"
              type="password"
              autoComplete="off"
              placeholder="Fornecido pela equipe de TI"
              value={tela.codigoAcesso}
              aoAlterar={tela.alterarCodigo}
              erro={tela.erros.codigoAcesso}
              ajuda="Protege o cadastro de administradores. Quem não tem o código pede a um administrador para ser cadastrado."
            />
            <Botao type="submit" largo carregando={tela.enviando}>
              Criar conta e entrar
            </Botao>
          </form>
        </>
      )}

      <p className="acesso__troca">
        Já tem uma conta?{' '}
        <button type="button" className="link-botao" onClick={irParaLogin}>
          Entrar
        </button>
      </p>
    </LayoutAcesso>
  );
}
