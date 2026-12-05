import { ReactNode } from 'react';
import { useSessao } from '../../controle/SessaoControle';
import { ROTULO_PERFIL } from '../../entidade/Usuario';
import { Icone, Marca, NomeIcone } from './Icone';
import { Avatar } from './Selos';

export interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: NomeIcone;
  /** Caso de uso atendido pela tela (aparece discreto no menu). */
  casoDeUso?: string;
}

/** Moldura das telas logadas: menu lateral verde + conta logada + botão sair. */
export function CascaPainel({ itens, rotaAtual, papel, children }: { itens: ItemMenu[]; rotaAtual: string; papel: string; children: ReactNode }) {
  const { usuario, sair } = useSessao();
  return (
    <div className="painel">
      <aside className="painel__lateral">
        <Marca clara subtitulo="Painel da Prefeitura" />
        <p className="painel__papel">{papel}</p>
        <nav className="painel__menu" aria-label="Menu principal">
          {itens.map((item) => (
            <a
              key={item.rota}
              href={`#${item.rota}`}
              className={`painel__item${rotaAtual === item.rota ? ' painel__item--ativo' : ''}`}
              aria-current={rotaAtual === item.rota ? 'page' : undefined}
            >
              <Icone nome={item.icone} />
              {item.rotulo}
              {item.casoDeUso ? <small>{item.casoDeUso}</small> : null}
            </a>
          ))}
        </nav>
        {usuario ? (
          <div className="painel__conta">
            <Avatar nome={usuario.nome} />
            <div className="painel__conta-texto">
              <strong>{usuario.nome}</strong>
              <span>{ROTULO_PERFIL[usuario.perfil]}</span>
            </div>
            <button type="button" className="painel__sair" onClick={() => sair()} aria-label="Sair" title="Sair">
              <Icone nome="sair" />
            </button>
          </div>
        ) : null}
      </aside>
      <main className="painel__principal">{children}</main>
    </div>
  );
}
