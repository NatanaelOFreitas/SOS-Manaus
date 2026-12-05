import { useEffect } from 'react';
import { CascaPainel, ItemMenu } from '../componentes/CascaPainel';
import { useRota } from '../navegacao';
import { DetalheOcorrenciaTela } from './DetalheOcorrenciaTela';
import { ListaOcorrenciasTela } from './ListaOcorrenciasTela';
import { PainelPrincipalTela } from './PainelPrincipalTela';

/**
 * Painel do GESTOR PÚBLICO (ator Gestor Público do Diagrama de Casos de Uso).
 *
 *   #/painel                    → UC15 Acessar painel principal (SD15)
 *   #/ocorrencias               → UC12 Visualizar ocorrências Prefeitura (SD12) + UC14 Buscar protocolo (SD14)
 *   #/ocorrencias/<protocolo>   → detalhes + UC13 Atualizar ocorrência (SD13, extend do UC12)
 *
 * São as 3 telas do "Painel do servidor" do protótipo do Design Sprint: Dashboard, Lista e Detalhes.
 */
const MENU: ItemMenu[] = [
  { rota: '/painel', rotulo: 'Painel principal', icone: 'painel', casoDeUso: 'UC15' },
  { rota: '/ocorrencias', rotulo: 'Ocorrências', icone: 'documento', casoDeUso: 'UC12·13·14' },
];

export function PainelGestor() {
  const [rota, ir] = useRota();
  const detalhe = rota.match(/^\/ocorrencias\/(.+)$/);
  const protocolo = detalhe ? decodeURIComponent(detalhe[1]) : null;
  const valida = rota === '/painel' || rota === '/ocorrencias' || !!protocolo;

  useEffect(() => {
    if (!valida) ir('/painel');
  }, [valida, ir]);

  const abrir = (p: string) => ir(`/ocorrencias/${encodeURIComponent(p)}`);

  return (
    <CascaPainel itens={MENU} rotaAtual={rota.startsWith('/ocorrencias') ? '/ocorrencias' : '/painel'} papel="Gestão de ocorrências">
      {protocolo ? (
        <DetalheOcorrenciaTela key={protocolo} protocolo={protocolo} aoVoltar={() => ir('/ocorrencias')} />
      ) : rota === '/ocorrencias' ? (
        <ListaOcorrenciasTela aoAbrir={abrir} />
      ) : (
        <PainelPrincipalTela aoAbrir={abrir} verTodas={() => ir('/ocorrencias')} />
      )}
    </CascaPainel>
  );
}
