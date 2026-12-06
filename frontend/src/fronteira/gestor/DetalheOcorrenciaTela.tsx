import { useDetalheOcorrenciaControle } from '../../controle/useDetalheOcorrenciaControle';
import { dataHora } from '../../entidade/datas';
import { ACAO_TRANSICAO, CAMINHO_FELIZ, COR_STATUS, ehStatusFinal, ROTULO_STATUS, StatusOcorrencia } from '../../entidade/Ocorrencia';
import { urlDaFoto } from '../api/ClienteApi';
import { Alerta, Botao, Toast } from '../componentes/Formulario';
import { Icone } from '../componentes/Icone';
import { StatusSelo } from '../componentes/Selos';
import { MapaOsm } from '../mapa/MapaOsm';

const LIMITE_OBSERVACAO = 1000;

/**
 * FRONTEIRA F-OCORRÊNCIA – Detalhes da ocorrência para o gestor (tela "Detalhes — Servidor" do protótipo).
 *
 * Mostra foto, descrição, localização (com mapa), categoria, protocolo, linha do tempo e a avaliação do cidadão (SD06).
 * UC13 Atualizar ocorrência (SD13 / VCP13): o gestor escolhe uma das setas do Diagrama de Estados que saem
 * do status atual e/ou escreve a observação interna, e clica em "Atualizar ocorrência".
 */
export function DetalheOcorrenciaTela({ protocolo, aoVoltar }: { protocolo: string; aoVoltar: () => void }) {
  const tela = useDetalheOcorrenciaControle(protocolo);
  const o = tela.ocorrencia;

  return (
    <>
      <button type="button" className="voltar" onClick={aoVoltar}>
        <Icone nome="voltar" tamanho={18} />
        Ocorrências
      </button>

      {tela.carregando && !o ? (
        <div className="cartao secao" aria-busy="true">
          <div className="esqueleto" style={{ width: 240, height: 24 }} />
          <div className="esqueleto" style={{ height: 280 }} />
        </div>
      ) : null}

      {tela.erro ? (
        <Alerta>
          {tela.erro}{' '}
          <button type="button" className="link-botao" onClick={tela.recarregar}>
            Tentar de novo
          </button>
        </Alerta>
      ) : null}

      {o ? (
        <>
          <div className="pagina__topo">
            <div>
              <div className="ocorrencia__topo">
                <h1 className="pagina__titulo">{o.protocolo}</h1>
                <StatusSelo status={o.status} />
              </div>
              <p className="pagina__descricao">
                {o.rotuloCategoria} · registrada em {dataHora(o.criadoEm)}
              </p>
            </div>
          </div>

          <div className="detalhe">
            {/* Coluna da esquerda: o que o cidadão registrou (SD08) */}
            <div className="detalhe__coluna">
              <section className="cartao secao">
                <img className="detalhe__foto" src={urlDaFoto(o.foto)} alt={`Foto da ocorrência ${o.protocolo}`} />
                <div>
                  <h2 style={{ margin: '4px 0 8px', fontSize: 17 }}>Descrição</h2>
                  <p className="descricao">{o.descricao}</p>
                </div>
                <dl className="dados">
                  <div>
                    <dt>Categoria</dt>
                    <dd>{o.rotuloCategoria}</dd>
                  </div>
                  <div>
                    <dt>Protocolo</dt>
                    <dd>{o.protocolo}</dd>
                  </div>
                  <div>
                    <dt>Endereço</dt>
                    <dd>{o.local.endereco || <span className="suave">Não informado</span>}</dd>
                  </div>
                  <div>
                    <dt>Bairro</dt>
                    <dd>{o.local.bairro || <span className="suave">Não informado</span>}</dd>
                  </div>
                  <div>
                    <dt>Coordenadas</dt>
                    <dd>
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${o.local.latitude}&mlon=${o.local.longitude}#map=18/${o.local.latitude}/${o.local.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {o.local.latitude.toFixed(5)}, {o.local.longitude.toFixed(5)}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt>Última atualização</dt>
                    <dd>{dataHora(o.atualizadoEm)}</dd>
                  </div>
                </dl>
              </section>

              <section className="cartao secao">
                <div className="secao__titulo">
                  <h2>Localização</h2>
                </div>
                <MapaOsm
                  centro={o.local}
                  zoomInicial={16}
                  altura={260}
                  marcadores={[{ id: o.id, latitude: o.local.latitude, longitude: o.local.longitude, cor: COR_STATUS[o.status].texto, titulo: o.protocolo }]}
                />
              </section>

              {/* SD06: avaliação do cidadão, depois de Resolvido */}
              {o.status === 'RS' ? (
                <section className="cartao secao">
                  <div className="secao__titulo">
                    <h2>Avaliação do cidadão</h2>
                  </div>
                  {o.avaliacao ? (
                    <div className="avaliacao">
                      <span className={`icone-destaque icone-destaque--${o.avaliacao.satisfacao ? 'verde' : 'perigo'}`}>
                        <Icone nome={o.avaliacao.satisfacao ? 'confere' : 'alerta'} />
                      </span>
                      <div>
                        <strong>{o.avaliacao.satisfacao ? 'Sim, foi resolvido' : 'Não foi resolvido'}</strong>
                        <p>{o.avaliacao.comentario || 'Sem comentário.'}</p>
                        <small className="suave">{dataHora(o.avaliacao.criadoEm)}</small>
                      </div>
                    </div>
                  ) : (
                    <p className="suave" style={{ margin: 0 }}>
                      O cidadão ainda não respondeu "O problema foi realmente resolvido?".
                    </p>
                  )}
                </section>
              ) : null}
            </div>

            {/* Coluna da direita: SD13 + linha do tempo */}
            <div className="detalhe__coluna">
              <section className="cartao secao">
                <div className="secao__titulo">
                  <h2>Atualizar ocorrência</h2>
                </div>
                {tela.erroSalvar ? <Alerta>{tela.erroSalvar}</Alerta> : null}

                {ehStatusFinal(o.status) ? (
                  <Alerta tipo="info">
                    <strong>{ROTULO_STATUS[o.status]}</strong> indica que esta ocorrência foi finalizada. O status não pode mais ser
                    alterado, mas você ainda pode editar a observação interna.
                  </Alerta>
                ) : (
                  <div className="opcoes-status" role="radiogroup" aria-label="Novo status">
                    <span className="suave" style={{ fontSize: 13.5 }}>
                      Status atual: <strong style={{ color: 'var(--texto)' }}>{ROTULO_STATUS[o.status]}</strong>. Escolha o próximo passo:
                    </span>
                    {tela.proximos.map((s: StatusOcorrencia) => {
                      const marcada = tela.novoStatus === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          role="radio"
                          aria-checked={marcada}
                          className={`opcao-status${marcada ? ' opcao-status--marcada' : ''}`}
                          onClick={() => tela.escolherStatus(marcada ? null : s)}
                        >
                          <span className="opcao-status__radio" />
                          <span>
                            <strong>
                              {ACAO_TRANSICAO[s].acao}
                              <StatusSelo status={s} />
                            </strong>
                            <small>{ACAO_TRANSICAO[s].explicacao}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <label className="campo">
                  <span className="campo__rotulo">Observação interna</span>
                  <textarea
                    className="area-texto"
                    value={tela.observacao}
                    maxLength={LIMITE_OBSERVACAO}
                    placeholder="Setor responsável, equipe, prazo... (só a prefeitura vê)"
                    onChange={(e) => tela.alterarObservacao(e.target.value)}
                  />
                  <span className="contador">
                    {tela.observacao.length}/{LIMITE_OBSERVACAO}
                  </span>
                </label>
                <Botao largo icone="confere" carregando={tela.salvando} disabled={!tela.podeSalvar} onClick={tela.atualizar}>
                  Atualizar ocorrência
                </Botao>
                {tela.novoStatus ? (
                  <span className="suave" style={{ fontSize: 13 }}>
                    Quem acompanha esta ocorrência no app será notificado da mudança.
                  </span>
                ) : null}
              </section>

              {/* SD09 / SD13: linha do tempo */}
              <section className="cartao secao">
                <div className="secao__titulo">
                  <h2>Linha do tempo</h2>
                </div>
                <LinhaDoTempo status={o.status} historico={o.historico ?? []} />
              </section>
            </div>
          </div>
        </>
      ) : null}

      <Toast mensagem={tela.mensagem} aoFechar={tela.limparMensagem} />
    </>
  );
}

/** Passos já percorridos (do histórico) e, em tracejado, os que faltam no caminho feliz. */
function LinhaDoTempo({
  status,
  historico,
}: {
  status: StatusOcorrencia;
  historico: { status: StatusOcorrencia; observacao: string | null; criadoEm: string }[];
}) {
  const feitos = historico.length ? historico : [{ status: 'RC' as StatusOcorrencia, observacao: null, criadoEm: '' }];
  const faltam = ehStatusFinal(status) ? [] : CAMINHO_FELIZ.slice(CAMINHO_FELIZ.indexOf(status) + 1);
  return (
    <ol className="linha-tempo">
      {feitos.map((r, i) => (
        <li key={`${r.status}-${i}`}>
          <span className="linha-tempo__ponto" style={{ background: COR_STATUS[r.status].texto }}>
            <Icone nome="confere" tamanho={12} />
          </span>
          <div>
            <strong>{ROTULO_STATUS[r.status]}</strong>
            {r.criadoEm ? <span>{dataHora(r.criadoEm)}</span> : null}
            {r.observacao ? <p>{r.observacao}</p> : null}
          </div>
        </li>
      ))}
      {faltam.map((s) => (
        <li key={`futuro-${s}`}>
          <span className="linha-tempo__ponto linha-tempo__ponto--futuro" />
          <div>
            <strong className="suave">{ROTULO_STATUS[s]}</strong>
            <span>Próxima etapa</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
