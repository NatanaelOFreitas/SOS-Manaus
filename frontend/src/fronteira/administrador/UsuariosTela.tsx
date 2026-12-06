import { useState } from 'react';
import { useSessao } from '../../controle/SessaoControle';
import { useUsuariosControle } from '../../controle/useUsuariosControle';
import { dataCurta } from '../../entidade/datas';
import { Perfil, ROTULO_PERFIL, telefoneFormatado } from '../../entidade/Usuario';
import { Alerta, Botao, Modal, Toast } from '../componentes/Formulario';
import { Icone } from '../componentes/Icone';
import { Avatar, PerfilSelo } from '../componentes/Selos';
import { NovaContaModal } from './NovaContaModal';

const FILTROS: { perfil?: Perfil; rotulo: string }[] = [
  { rotulo: 'Todos' },
  { perfil: 'CIDADAO', rotulo: 'Cidadãos' },
  { perfil: 'GESTOR', rotulo: 'Gestores' },
  { perfil: 'ADMINISTRADOR', rotulo: 'Administradores' },
];

/**
 * FRONTEIRA F-USUÁRIO / F-ADMINISTRADOR – tela "Usuários" do administrador.
 *
 * UC02 Cadastrar gestor ........ botão "Novo gestor"        (SD02)
 * UC17 Cadastrar administrador . botão "Novo administrador" (SD17)
 * UC03 Remover usuário ......... lista (buscarUsuario) + "Remover" + confirmação (SD03 1.1.1 / 1.1.1.1)
 */
export function UsuariosTela() {
  const { usuario: logado } = useSessao();
  const tela = useUsuariosControle();
  const [novaConta, setNovaConta] = useState<'GESTOR' | 'ADMINISTRADOR' | null>(null);

  return (
    <>
      <div className="pagina__topo">
        <div>
          <h1 className="pagina__titulo">Usuários</h1>
          <p className="pagina__descricao">Cadastre gestores e administradores e remova contas do sistema.</p>
        </div>
        <div className="pagina__acoes">
          <Botao variante="secundario" icone="escudo" onClick={() => setNovaConta('ADMINISTRADOR')}>
            Novo administrador
          </Botao>
          <Botao icone="mais" onClick={() => setNovaConta('GESTOR')}>
            Novo gestor
          </Botao>
        </div>
      </div>

      <section className="cartao">
        <div className="barra-filtros">
          <label className="busca">
            <span className="visualmente-oculto">Buscar por nome ou e-mail</span>
            <Icone nome="lupa" tamanho={18} />
            <input
              type="search"
              placeholder="Buscar por nome ou e-mail"
              value={tela.busca}
              onChange={(e) => tela.setBusca(e.target.value)}
              maxLength={120}
            />
          </label>
          <div className="chips" role="group" aria-label="Filtrar por perfil">
            {FILTROS.map((f) => (
              <button
                key={f.rotulo}
                type="button"
                className={`chip${tela.perfil === f.perfil ? ' chip--ativo' : ''}`}
                aria-pressed={tela.perfil === f.perfil}
                onClick={() => tela.setPerfil(f.perfil)}
              >
                {f.rotulo}
              </button>
            ))}
          </div>
        </div>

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

        {!tela.erro && !tela.carregando && tela.usuarios.length === 0 ? (
          <div className="vazio">
            <span className="vazio__icone">
              <Icone nome="pessoas" tamanho={26} />
            </span>
            <strong>Nenhum usuário encontrado</strong>
            <span>{tela.busca || tela.perfil ? 'Tente outra busca ou outro filtro.' : 'Cadastre o primeiro gestor pelo botão acima.'}</span>
          </div>
        ) : null}

        {tela.usuarios.length > 0 || (tela.carregando && !tela.erro) ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="tabela">
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Perfil</th>
                  <th className="ocultar-celular">Telefone</th>
                  <th className="ocultar-celular">Cadastro</th>
                  <th className="tabela__acao">
                    <span className="visualmente-oculto">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {tela.usuarios.map((u) => {
                  const ehVoce = u.id === logado?.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="pessoa">
                          <Avatar nome={u.nome} />
                          <div style={{ minWidth: 0 }}>
                            <strong>
                              {u.nome}
                              {ehVoce ? <span className="voce">você</span> : null}
                            </strong>
                            <span className="pessoa__email">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <PerfilSelo perfil={u.perfil} />
                      </td>
                      <td className="ocultar-celular suave">{u.telefone ? telefoneFormatado(u.telefone) : '—'}</td>
                      <td className="ocultar-celular suave">{dataCurta(u.criadoEm)}</td>
                      <td className="tabela__acao">
                        <Botao
                          variante="fantasma"
                          pequeno
                          icone="lixeira"
                          disabled={ehVoce}
                          title={ehVoce ? 'Você não pode remover a sua própria conta' : `Remover ${u.nome}`}
                          onClick={() => tela.solicitarRemocao(u)}
                        >
                          Remover
                        </Botao>
                      </td>
                    </tr>
                  );
                })}
                {tela.carregando
                  ? Array.from({ length: tela.usuarios.length ? 2 : 5 }, (_, i) => (
                      <tr key={`carregando-${i}`} aria-hidden>
                        <td>
                          <div className="pessoa">
                            <span className="avatar" />
                            <div style={{ flex: 1, display: 'grid', gap: 6 }}>
                              <div className="esqueleto" style={{ width: '45%' }} />
                              <div className="esqueleto" style={{ width: '65%', height: 12 }} />
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="esqueleto" style={{ width: 90 }} />
                        </td>
                        <td className="ocultar-celular">
                          <div className="esqueleto" style={{ width: 110 }} />
                        </td>
                        <td className="ocultar-celular">
                          <div className="esqueleto" style={{ width: 80 }} />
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

      {/* SD02 / SD17 */}
      {novaConta ? (
        <NovaContaModal
          tipo={novaConta}
          aoFechar={() => setNovaConta(null)}
          aoConcluir={(_, mensagem) => {
            setNovaConta(null);
            tela.mostrarMensagem(mensagem);
            tela.recarregar();
          }}
        />
      ) : null}

      {/* SD03 1.1.1 solicitarDelete(confirmacao) → 1.1.1.1 confirmarDelete(confirmacao) */}
      {tela.paraRemover ? (
        <Modal
          titulo="Remover usuário?"
          subtitulo="A conta é desativada: a pessoa não entra mais e as sessões abertas caem. O histórico das ocorrências é mantido."
          icone="lixeira"
          tom="perigo"
          aoFechar={tela.removendo ? undefined : tela.cancelarRemocao}
          rodape={
            <>
              <Botao variante="secundario" onClick={tela.cancelarRemocao} disabled={tela.removendo}>
                Cancelar
              </Botao>
              <Botao variante="perigo" icone="lixeira" carregando={tela.removendo} onClick={tela.confirmarRemocao}>
                Remover usuário
              </Botao>
            </>
          }
        >
          <div className="resumo-remocao">
            <Avatar nome={tela.paraRemover.nome} />
            <div>
              <strong>{tela.paraRemover.nome}</strong>
              <span>
                {tela.paraRemover.email} · {ROTULO_PERFIL[tela.paraRemover.perfil]}
              </span>
            </div>
          </div>
          {tela.erroRemocao ? <Alerta>{tela.erroRemocao}</Alerta> : null}
        </Modal>
      ) : null}

      {/* 1.1.1.1.2 mensagemDelete() / mensagemCadastroRealizado() */}
      <Toast mensagem={tela.mensagem} aoFechar={tela.limparMensagem} />
    </>
  );
}
