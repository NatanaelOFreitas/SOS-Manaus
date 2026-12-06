import { useMemo, useState } from 'react';
import { useSessao } from '../../controle/SessaoControle';
import { usePainelPrincipalControle } from '../../controle/usePainelPrincipalControle';
import { dataCurta } from '../../entidade/datas';
import {
  CATEGORIAS,
  CENTRO_DE_MANAUS,
  COR_STATUS,
  enderecoResumido,
  ROTULO_CATEGORIA,
  ROTULO_STATUS,
  STATUS,
  StatusOcorrencia,
} from '../../entidade/Ocorrencia';
import { urlDaFoto } from '../api/ClienteApi';
import { Alerta, Botao } from '../componentes/Formulario';
import { Icone, NomeIcone } from '../componentes/Icone';
import { StatusSelo } from '../componentes/Selos';
import { MapaOsm } from '../mapa/MapaOsm';

/** Cartões do topo, como no protótipo: total, em análise, em atendimento e resolvidas (+ aguardando análise). */
const NUMEROS: { rotulo: string; status?: StatusOcorrencia; icone: NomeIcone; dica: string }[] = [
  { rotulo: 'Total de solicitações', icone: 'documento', dica: 'Ocorrências ativas no sistema' },
  { rotulo: 'Recebidas', status: 'RC', icone: 'caixa', dica: 'Aguardando análise' },
  { rotulo: 'Em análise', status: 'EA', icone: 'lupa', dica: 'Queixa sendo avaliada' },
  { rotulo: 'Em atendimento', status: 'ED', icone: 'maleta', dica: 'Equipe trabalhando' },
  { rotulo: 'Resolvidas', status: 'RS', icone: 'confere', dica: 'Serviço concluído' },
];

/**
 * FRONTEIRA F-OCORRÊNCIA – Painel principal do gestor (UC15, SD15 / VCP15).
 * Mostra 1.1.1 acessarPainelPrincipal(): totais por status, ocorrências recentes, mapa de Manaus e totais por categoria.
 */
export function PainelPrincipalTela({ aoAbrir, verTodas }: { aoAbrir: (protocolo: string) => void; verTodas: () => void }) {
  const { usuario } = useSessao();
  const tela = usePainelPrincipalControle();
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const painel = tela.painel;

  const marcadores = useMemo(
    () =>
      tela.noMapa.map((o) => ({
        id: o.id,
        latitude: o.local.latitude,
        longitude: o.local.longitude,
        cor: COR_STATUS[o.status].texto,
        titulo: `${o.protocolo} · ${o.rotuloCategoria} · ${ROTULO_STATUS[o.status]}`,
      })),
    [tela.noMapa],
  );
  const escolhida = tela.noMapa.find((o) => o.id === selecionado) ?? null;
  const maiorCategoria = painel ? Math.max(1, ...Object.values(painel.porCategoria)) : 1;

  return (
    <>
      <div className="pagina__topo">
        <div>
          <h1 className="pagina__titulo">Olá, {usuario?.nome.split(' ')[0]}</h1>
          <p className="pagina__descricao">Visão geral das ocorrências registradas pelos cidadãos de Manaus.</p>
        </div>
        <div className="pagina__acoes">
          <Botao variante="secundario" icone="recarregar" onClick={tela.recarregar} disabled={tela.carregando}>
            Atualizar
          </Botao>
          <Botao icone="documento" onClick={verTodas}>
            Ver todas as ocorrências
          </Botao>
        </div>
      </div>

      {tela.erro ? (
        <div style={{ marginBottom: 20 }}>
          <Alerta>
            {tela.erro}{' '}
            <button type="button" className="link-botao" onClick={tela.recarregar}>
              Tentar de novo
            </button>
          </Alerta>
        </div>
      ) : null}

      {/* SD15: totais por status */}
      <section className="numeros" aria-label="Totais">
        {NUMEROS.map((n) => {
          const valor = !painel ? null : n.status ? painel.porStatus[n.status] : painel.total;
          const cor = n.status ? COR_STATUS[n.status] : { texto: 'var(--verde)', fundo: 'var(--verde-claro)' };
          return (
            <div key={n.rotulo} className="cartao numero">
              <div className="numero__topo">
                {n.rotulo}
                <span className="numero__icone" style={{ color: cor.texto, background: cor.fundo }}>
                  <Icone nome={n.icone} tamanho={18} />
                </span>
              </div>
              {valor === null ? <div className="esqueleto" style={{ height: 32, width: 60 }} /> : <strong>{valor}</strong>}
              <small>
                {n.dica}
                {!n.status && painel ? ` · ${painel.porStatus.RU} recusada${painel.porStatus.RU === 1 ? '' : 's'}` : ''}
              </small>
            </div>
          );
        })}
      </section>

      <div className="grade-painel">
        {/* Pequeno mapa de Manaus com as ocorrências (protótipo) */}
        <section className="cartao secao">
          <div className="secao__titulo">
            <h2>Mapa das ocorrências</h2>
            <span className="suave" style={{ fontSize: 13 }}>
              {tela.noMapa.length} mais recentes
            </span>
          </div>
          <div style={{ position: 'relative' }}>
            <MapaOsm
              centro={CENTRO_DE_MANAUS}
              zoomInicial={12}
              marcadores={marcadores}
              ajustarAosMarcadores
              altura={360}
              selecionado={selecionado}
              aoSelecionar={setSelecionado}
            />
            {escolhida ? (
              <div className="mapa-cartao">
                <img src={urlDaFoto(escolhida.foto)} alt="" />
                <div>
                  <strong>
                    {escolhida.protocolo} · {escolhida.rotuloCategoria}
                  </strong>
                  <span>{enderecoResumido(escolhida.local)}</span>
                </div>
                <Botao pequeno onClick={() => aoAbrir(escolhida.protocolo)}>
                  Abrir
                </Botao>
                <Botao variante="fantasma" pequeno aria-label="Fechar" onClick={() => setSelecionado(null)}>
                  <Icone nome="fechar" tamanho={16} />
                </Botao>
              </div>
            ) : null}
          </div>
          <div className="legenda">
            {STATUS.map((s) => (
              <span key={s}>
                <i style={{ background: COR_STATUS[s].texto }} />
                {ROTULO_STATUS[s]}
              </span>
            ))}
          </div>
        </section>

        {/* SD15: ocorrências recentes */}
        <section className="cartao secao">
          <div className="secao__titulo">
            <h2>Ocorrências recentes</h2>
            <button type="button" className="link-botao" onClick={verTodas}>
              Ver todas
            </button>
          </div>
          {painel && painel.recentes.length === 0 ? (
            <div className="vazio" style={{ padding: '32px 12px' }}>
              <span className="vazio__icone">
                <Icone nome="caixa" tamanho={26} />
              </span>
              <strong>Nenhuma ocorrência ainda</strong>
              <span>As ocorrências registradas pelo app aparecem aqui.</span>
            </div>
          ) : null}
          <div className="recentes">
            {!painel
              ? Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className="recente" aria-hidden>
                    <div className="esqueleto" style={{ height: 42 }} />
                    <div style={{ display: 'grid', gap: 6 }}>
                      <div className="esqueleto" style={{ width: '60%' }} />
                      <div className="esqueleto" style={{ width: '80%', height: 12 }} />
                    </div>
                    <span />
                  </div>
                ))
              : painel.recentes.map((o) => (
                  <a
                    key={o.id}
                    className="recente"
                    href={`#/ocorrencias/${encodeURIComponent(o.protocolo)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      aoAbrir(o.protocolo);
                    }}
                  >
                    <img src={urlDaFoto(o.foto)} alt="" loading="lazy" />
                    <div style={{ minWidth: 0 }}>
                      <strong>
                        {o.protocolo} · {o.rotuloCategoria}
                      </strong>
                      <span>
                        {o.local.bairro ?? 'Bairro não informado'} · {dataCurta(o.criadoEm)}
                      </span>
                    </div>
                    <StatusSelo status={o.status} />
                  </a>
                ))}
          </div>
        </section>
      </div>

      {/* SD15: totais por categoria */}
      <section className="cartao secao">
        <div className="secao__titulo">
          <h2>Ocorrências por categoria</h2>
        </div>
        <div className="barras">
          {CATEGORIAS.map((c) => {
            const valor = painel?.porCategoria[c] ?? 0;
            return (
              <div key={c} className="barra">
                <div className="barra__rotulo">
                  <span>{ROTULO_CATEGORIA[c]}</span>
                  <b>{painel ? valor : '–'}</b>
                </div>
                <div className="barra__trilho">
                  <i style={{ width: `${(valor / maiorCategoria) * 100}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
