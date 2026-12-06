import { useNovaContaControle } from '../../controle/useNovaContaControle';
import { UsuarioPublico } from '../../entidade/Usuario';
import { Alerta, Botao, Campo, Modal } from '../componentes/Formulario';

/**
 * FRONTEIRA F-ADMINISTRADOR – formulário de nova conta.
 *   tipo GESTOR        → UC02 / SD02 1: inserirCadastroGestor(login, senha, tipoUsuario)
 *   tipo ADMINISTRADOR → UC17 / SD17 1: inserirCadastroAdministrador(login, senha, tipoUsuario)
 * Ao concluir: 1.1.1.1.2.2.1 mensagemCadastroRealizado("cadastro realizado com sucesso").
 */
export function NovaContaModal({
  tipo,
  aoFechar,
  aoConcluir,
}: {
  tipo: 'GESTOR' | 'ADMINISTRADOR';
  aoFechar: () => void;
  aoConcluir: (usuario: UsuarioPublico, mensagem: string) => void;
}) {
  const tela = useNovaContaControle(tipo, aoConcluir);
  const gestor = tipo === 'GESTOR';
  const idForm = `form-nova-conta-${tipo}`;

  return (
    <Modal
      titulo={gestor ? 'Cadastrar gestor público' : 'Cadastrar administrador'}
      subtitulo={
        gestor
          ? 'O gestor entra no painel da prefeitura para acompanhar e atualizar as ocorrências.'
          : 'O novo administrador terá os mesmos poderes que você: contas e remoção de ocorrências.'
      }
      icone={gestor ? 'maleta' : 'escudo'}
      tom={gestor ? 'verde' : 'roxo'}
      aoFechar={tela.enviando ? undefined : aoFechar}
      rodape={
        <>
          <Botao variante="secundario" onClick={aoFechar} disabled={tela.enviando}>
            Cancelar
          </Botao>
          <Botao type="submit" form={idForm} carregando={tela.enviando} icone="mais">
            {gestor ? 'Cadastrar gestor' : 'Cadastrar administrador'}
          </Botao>
        </>
      }
    >
      <form id={idForm} onSubmit={tela.cadastrar} noValidate style={{ display: 'grid', gap: 16 }}>
        {tela.erro ? <Alerta>{tela.erro}</Alerta> : null}
        <Campo
          rotulo="Nome"
          icone="pessoa"
          autoComplete="off"
          placeholder="Nome completo"
          value={tela.conta.nome}
          aoAlterar={(v) => tela.alterar('nome', v)}
          erro={tela.erros.nome}
        />
        <Campo
          rotulo="E-mail (login)"
          icone="email"
          type="email"
          autoComplete="off"
          placeholder="nome@manaus.am.gov.br"
          value={tela.conta.email}
          aoAlterar={(v) => tela.alterar('email', v)}
          erro={tela.erros.email}
        />
        <div className="linha-dupla">
          <Campo
            rotulo="Senha inicial"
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
        <Alerta tipo="info">Passe o e-mail e a senha inicial para a pessoa. Ela entra pela tela de login do painel.</Alerta>
      </form>
    </Modal>
  );
}
