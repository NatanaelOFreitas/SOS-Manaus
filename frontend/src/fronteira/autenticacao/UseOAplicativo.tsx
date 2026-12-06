import { APP_URL } from '../api/ClienteApi';
import { Botao } from '../componentes/Formulario';
import { Icone } from '../componentes/Icone';

/**
 * Recusa do cidadão no painel.
 *
 * Diagrama de Casos de Uso: o Cidadão é "Usuário do app"; os casos de uso dele
 * (UC04 Cadastrar cidadão, UC08 Registrar ocorrências, UC05/UC09/UC10/UC11) ficam no aplicativo Android.
 * Aparece no login (SD01 1.1.3 acessoNegado) e no cadastro (quando a pessoa escolhe "Sou cidadão").
 */
export function UseOAplicativo({
  mensagem,
  aoVoltar,
  rotuloVoltar = 'Voltar',
  comTitulo = true,
}: {
  mensagem?: string;
  aoVoltar: () => void;
  rotuloVoltar?: string;
  /** false quando já está dentro de uma janela com título. */
  comTitulo?: boolean;
}) {
  return (
    <div className="use-app">
      <span className="use-app__celular">
        <Icone nome="celular" tamanho={36} />
      </span>
      <div>
        {comTitulo ? <h2>Cidadão, use o aplicativo</h2> : null}
        <p style={{ marginTop: comTitulo ? 8 : 0 }}>
          {mensagem ??
            'O painel web é só para a equipe da prefeitura. O cadastro e o registro de ocorrências do cidadão são feitos pelo aplicativo SOS Manaus.'}
        </p>
      </div>
      <ol className="use-app__passos">
        <li>Instale o app SOS Manaus no seu celular Android</li>
        <li>Crie a sua conta ou entre com o seu e-mail</li>
        <li>Fotografe o problema e acompanhe o protocolo</li>
      </ol>
      <div className="use-app__acoes">
        <a className="botao botao--primario" href={APP_URL} target="_blank" rel="noreferrer">
          <Icone nome="download" tamanho={18} />
          Baixar o aplicativo
        </a>
        <Botao variante="secundario" onClick={aoVoltar}>
          {rotuloVoltar}
        </Botao>
      </div>
    </div>
  );
}
