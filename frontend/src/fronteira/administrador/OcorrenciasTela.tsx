import { FormEvent } from 'react';
import { useOcorrenciasControle } from '../../controle/useOcorrenciasControle';
import { dataHora } from '../../entidade/datas';
import { Categoria, CATEGORIAS, enderecoResumido, ROTULO_CATEGORIA, ROTULO_STATUS, STATUS, StatusOcorrencia } from '../../entidade/Ocorrencia';
import { urlDaFoto } from '../api/ClienteApi';
import { Alerta, Botao, Modal, Toast } from '../componentes/Formulario';
import { Icone } from '../componentes/Icone';
import { StatusSelo } from '../componentes/Selos';

/**
 * FRONTEIRA F-OCORRÊNCIA – tela "Ocorrências" do administrador (UC16 Remover ocorrências, SD16 / VCP16).
 *
 * Localizar: filtros por categoria, status e bairro (SD12, RN07) ou busca pelo protocolo (SD14).
 * Remover:   1 solicitaRemoverOcorrencias() → 1.1.1 solicitaDelete() (confirmação)
 *            → 1.1.1.1 confirmarDelete() → 1.1.1.1.2 mensagemDelete().
 * A remoção é lógica: a ocorrência some das listas, do mapa e do app, mas continua no banco.
 */
export function OcorrenciasTela() {
  const tela = useOcorrenciasControle();
  const temFiltro = Object.keys(tela.filtros).length > 0;

  const pesquisar = (e: FormEvent) => {
    e.preventDefault();
    tela.pesquisarProtocolo();
  };

  return (
    <>
      <div className="pagina__topo">
        <div>
          <h1 className="pagina__titulo">Ocorrências</h1>
          <p className="pagina__descricao">Localize ocorrências indevidas (spam, fotos impróprias, duplicadas) e remova do sistema.</p>
        </div>
        <div className="pagina__acoes">
          <Botao variante="secundario" icone="recarregar" onClick={tela.recarregar} disabled={tela.carregando}>
            Atualizar
          </Botao>
        </div>
      </div>

      <section className="cartao">
        <div className="barra-filtros">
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
            <span>{tela.protocoloBuscado || temFiltro ? 'Confira o protocolo ou mude os filtros.' : 'As ocorrências registradas pelo app aparecem aqui.'}</span>
          </div>
        ) : null}

        <div className="ocorrencias">
          {tela.ocorrencias.map((o) => (
            <article key={o.id} className="ocorrencia">
              <img className="ocorrencia__foto" src={urlDaFoto(o.foto)} alt={`Foto da ocorrência ${o.protocolo}`} loading="lazy" />
              <div style={{ minWidth: 0 }}>
                <div className="ocorrencia__topo">
                  <span className="ocorrencia__protocolo">{o.protocolo}</span>
                  <StatusSelo status={o.status} />
                  <span className="ocorrencia__categoria">{o.rotuloCategoria ?? ROTULO_CATEGORIA[o.categoria]}</span>
                </div>
                <p className="ocorrencia__descricao">{o.descricao}</p>
                <div className="ocorrencia__meta">
                  <span>
                    <Icone nome="alfinete" tamanho={14} />
                    {enderecoResumido(o.local)}
                  </span>
                  <span>
                    <Icone nome="calendario" tamanho={14} />
                    {dataHora(o.criadoEm)}
                  </span>
                </div>
              </div>
              <Botao variante="secundario" pequeno icone="lixeira" onClick={() => tela.solicitarRemocao(o)}>
                Remover
              </Botao>
            </article>
          ))}
          {tela.carregando
            ? Array.from({ length: tela.ocorrencias.length ? 2 : 4 }, (_, i) => (
                <div key={`carregando-${i}`} className="ocorrencia" aria-hidden>
                  <div className="ocorrencia__foto esqueleto" />
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div className="esqueleto" style={{ width: '40%' }} />
                    <div className="esqueleto" style={{ width: '80%' }} />
                    <div className="esqueleto" style={{ width: '55%', height: 12 }} />
                  </div>
                  <span />
                </div>
              ))
            : null}
        </div>

        {tela.temMais && !tela.carregando ? (
          <div className="mais">
            <Botao variante="secundario" onClick={tela.carregarMais}>
              Carregar mais
            </Botao>
          </div>
        ) : null}
      </section>

      {/* SD16 1.1.1 solicitaDelete() → 1.1.1.1 confirmarDelete() */}
      {tela.paraRemover ? (
        <Modal
          titulo="Remover ocorrência?"
          subtitulo="A ocorrência deixa de aparecer no painel, no mapa e no app do cidadão. O registro continua guardado no banco (remoção lógica)."
          icone="lixeira"
          tom="perigo"
          aoFechar={tela.removendo ? undefined : tela.cancelarRemocao}
          rodape={
            <>
              <Botao variante="secundario" onClick={tela.cancelarRemocao} disabled={tela.removendo}>
                Cancelar
              </Botao>
              <Botao variante="perigo" icone="lixeira" carregando={tela.removendo} onClick={tela.confirmarRemocao}>
                Remover ocorrência
              </Botao>
            </>
          }
        >
          <div className="resumo-remocao">
            <img src={urlDaFoto(tela.paraRemover.foto)} alt="" />
            <div style={{ minWidth: 0 }}>
              <strong>
                {tela.paraRemover.protocolo} · {tela.paraRemover.rotuloCategoria}
              </strong>
              <span>{enderecoResumido(tela.paraRemover.local)}</span>
            </div>
          </div>
          {tela.erroRemocao ? <Alerta>{tela.erroRemocao}</Alerta> : null}
        </Modal>
      ) : null}

      {/* 1.1.1.1.2 mensagemDelete() */}
      <Toast mensagem={tela.mensagem} aoFechar={tela.limparMensagem} />
    </>
  );
}
