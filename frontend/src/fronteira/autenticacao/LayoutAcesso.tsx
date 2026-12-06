import { ReactNode } from 'react';
import { useStatusApi } from '../../controle/useStatusApi';
import { Icone, Marca } from '../componentes/Icone';

/** Moldura das telas de login e cadastro do painel: faixa verde da prefeitura + formulário. */
export function LayoutAcesso({ children }: { children: ReactNode }) {
  const status = useStatusApi();
  const rotulo = { verificando: 'Verificando o servidor…', online: 'Servidor conectado', offline: 'Servidor fora do ar' }[status];
  return (
    <div className="acesso">
      <aside className="acesso__lateral">
        <Marca clara subtitulo="Painel da Prefeitura" />
        <div className="acesso__chamada">
          <h1>Os problemas da cidade, num só lugar.</h1>
          <p>
            Os cidadãos registram buracos, lixo, alagamentos e iluminação pelo app. Aqui a prefeitura acompanha, atualiza e resolve
            cada ocorrência.
          </p>
          <ul className="acesso__destaques">
            <li>
              <span>
                <Icone nome="maleta" tamanho={18} />
              </span>
              Gestores públicos tratam as ocorrências
            </li>
            <li>
              <span>
                <Icone nome="escudo" tamanho={18} />
              </span>
              Administradores gerenciam contas e conteúdo
            </li>
            <li>
              <span>
                <Icone nome="celular" tamanho={18} />
              </span>
              Cidadãos usam o aplicativo SOS Manaus
            </li>
          </ul>
        </div>
        <span className="acesso__rodape-lateral">Prefeitura de Manaus · SOS Manaus</span>
      </aside>
      <main className="acesso__principal">
        <div className="acesso__conteudo">{children}</div>
        <span className={`status-api status-api--${status}`}>
          <span className="status-api__ponto" />
          {rotulo}
        </span>
      </main>
    </div>
  );
}
