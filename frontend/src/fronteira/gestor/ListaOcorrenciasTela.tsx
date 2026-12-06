import { FormEvent, KeyboardEvent } from 'react';
import { useLocalizarOcorrencias } from '../../controle/useLocalizarOcorrencias';
import { dataCurta } from '../../entidade/datas';
import { Categoria, CATEGORIAS, ROTULO_CATEGORIA, ROTULO_STATUS, STATUS, StatusOcorrencia } from '../../entidade/Ocorrencia';
import { Alerta, Botao } from '../componentes/Formulario';
import { Icone } from '../componentes/Icone';
import { StatusSelo } from '../componentes/Selos';

/**
 * FRONTEIRA F-OCORRÊNCIA – Lista de ocorrências do gestor.
 *
 * UC12 Visualizar ocorrências Prefeitura (SD12 / VCP12): tabela do protótipo (protocolo, categoria,
 *      bairro, data, status) com os filtros da RN07 (categoria, status e bairro).
 * UC14 Buscar protocolo (SD14 / VCP14): campo de busca pelo protocolo.
 * Clicar numa linha abre os detalhes, onde fica o UC13 Atualizar ocorrência (extend do UC12).
 */
export function ListaOcorrenciasTela({ aoAbrir }: { aoAbrir: (protocolo: string) => void }) {
  const tela = useLocalizarOcorrencias(25);
  const temFiltro = Object.keys(tela.filtros).length > 0;

  const pesquisar = (e: FormEvent) => {
    e.preventDefault();
    tela.pesquisarProtocolo();
  };
  const teclaNaLinha = (e: KeyboardEvent, protocolo: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      aoAbrir(protocolo);
    }
  };

  return (
    <>
      <div className="pagina__topo">
        <div>
          <h1 className="pagina__titulo">Ocorrências</h1>
          <p className="pagina__descricao">Filtre, encontre pelo protocolo e abra uma ocorrência para atualizar o status.</p>
        </div>
        <div className="pagina__acoes">
          <Botao variante="secundario" icone="recarregar" onClick={tela.recarregar} disabled={tela.carregando}>
            Atualizar
          </Botao>
        </div>
      </div>

      <section className="cartao">
        <div className="barra-filtros">
          {/* SD14 */}
          <form className="protocolo-busca" onSubmit={pesquisar} role="search">
            <label className="busca">
              <span className="visualmente-oculto">Buscar pelo protocolo</span>
              <Icone nome="lupa" tamanho={18} />
              <input
                type="search"
                placeholder="Protocolo (SOS-2026-00042)"
                value={tela.protocolo}
                onChange={(e) => tela.setProtocolo(e.target.value)}
                aria-invalid={tela.erroProtocolo ? true : undefined}
              />
            </label>
            <Botao type="submit" variante="secundario">
              Buscar
            </Botao>
          </form>
          {/* SD12 / RN07 */}
          <select
            className="selecao"
            aria-label="Categoria"
            value={tela.filtros.categoria ?? ''}
            disabled={!!tela.protocoloBuscado}
            onChange={(e) => tela.alterarFiltro('categoria', (e.target.value || undefined) as Categoria | undefined)}
          >
            <option value="">Todas as categorias</option>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {ROTULO_CATEGORIA[c]}
              </option>
            ))}
          </select>
          <select
            className="selecao"
            aria-label="Status"
            value={tela.filtros.status ?? ''}
            disabled={!!tela.protocoloBuscado}
            onChange={(e) => tela.alterarFiltro('status', (e.target.value || undefined) as StatusOcorrencia | undefined)}
          >
            <option value="">Todos os status</option>
            {STATUS.map((s) => (
              <option key={s} value={s}>
                {ROTULO_STATUS[s]}
              </option>
            ))}
          </select>
          <input
            className="filtro-texto"
            type="text"
            aria-label="Bairro"
            placeholder="Bairro"
            maxLength={120}
            value={tela.filtros.bairro ?? ''}
            disabled={!!tela.protocoloBuscado}
            onChange={(e) => tela.alterarFiltro('bairro', e.target.value)}
          />
          {temFiltro && !tela.protocoloBuscado ? (
            <Botao variante="fantasma" pequeno onClick={tela.limparFiltros}>
              Limpar filtros
            </Botao>
          ) : null}
        </div>

        {tela.erroProtocolo ? (
          <div style={{ padding: '12px 16px 0' }}>
            <Alerta tipo="alerta">{tela.erroProtocolo}</Alerta>
          </div>
        ) : null}
        {tela.protocoloBuscado ? (
          <div style={{ padding: '12px 16px 0' }}>
            <Alerta tipo="info">
              Resultado da busca pelo protocolo <strong>{tela.protocoloBuscado}</strong>.{' '}
              <button type="button" className="link-botao" onClick={tela.limparProtocolo}>
                Ver todas
              </button>
            </Alerta>
          </div>
        ) : null}
        {tela.erro ? (
          <div style={{ padding: 16 }}>
            <Alerta>
              {tela.erro}{' '}
              <button type="button" className="link-botao" onClick={tela.recarregar}>
                Tentar de novo
              </button>
            </Alerta>
          </div>
        ) : null}

        {!tela.erro && !tela.carregando && tela.ocorrencias.length === 0 ? (
          <div className="vazio">
            <span className="vazio__icone">
              <Icone nome="caixa" tamanho={26} />
            </span>
            <strong>{tela.protocoloBuscado ? 'Nenhuma ocorrência com esse protocolo' : 'Nenhuma ocorrência encontrada'}</strong>
            <span>
              {tela.protocoloBuscado || temFiltro
                ? 'Confira o protocolo ou mude os filtros (o bairro precisa ser o nome completo).'
                : 'As ocorrências registradas pelo app aparecem aqui.'}
            </span>
          </div>
        ) : null}

        {tela.ocorrencias.length > 0 || (tela.carregando && !tela.erro) ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="tabela">
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Categoria</th>
                  <th className="ocultar-celular">Bairro</th>
                  <th className="ocultar-celular">Data</th>
                  <th>Status</th>
                  <th className="tabela__acao">
                    <span className="visualmente-oculto">Abrir</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {tela.ocorrencias.map((o) => (
                  <tr
                    key={o.id}
                    className="linha-clicavel"
                    tabIndex={0}
                    onClick={() => aoAbrir(o.protocolo)}
                    onKeyDown={(e) => teclaNaLinha(e, o.protocolo)}
                    aria-label={`Abrir ${o.protocolo}`}
                  >
                    <td className="protocolo-celula">{o.protocolo}</td>
                    <td>{o.rotuloCategoria ?? ROTULO_CATEGORIA[o.categoria]}</td>
                    <td className="ocultar-celular">{o.local.bairro ?? <span className="suave">—</span>}</td>
                    <td className="ocultar-celular suave">{dataCurta(o.criadoEm)}</td>
                    <td>
                      <StatusSelo status={o.status} />
                    </td>
                    <td className="tabela__acao suave">
                      <Icone nome="avancar" tamanho={18} />
                    </td>
                  </tr>
                ))}
                {tela.carregando
                  ? Array.from({ length: tela.ocorrencias.length ? 2 : 6 }, (_, i) => (
                      <tr key={`carregando-${i}`} aria-hidden>
                        <td>
                          <div className="esqueleto" style={{ width: 120 }} />
                        </td>
                        <td>
                          <div className="esqueleto" style={{ width: 90 }} />
                        </td>
                        <td className="ocultar-celular">
                          <div className="esqueleto" style={{ width: 100 }} />
                        </td>
                        <td className="ocultar-celular">
                          <div className="esqueleto" style={{ width: 80 }} />
                        </td>
                        <td>
                          <div className="esqueleto" style={{ width: 90 }} />
                        </td>
                        <td />
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </div>
        ) : null}

        {tela.temMais && !tela.carregando ? (
          <div className="mais">
            <Botao variante="secundario" onClick={tela.carregarMais}>
              Carregar mais
            </Botao>
          </div>
        ) : null}
      </section>
    </>
  );
}
