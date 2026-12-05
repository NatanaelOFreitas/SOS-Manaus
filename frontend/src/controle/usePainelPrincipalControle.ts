import { useCallback, useEffect, useState } from 'react';
import { OcorrenciaPrefeitura, PainelPrincipal } from '../entidade/Ocorrencia';
import { ErroApi, listarOcorrencias, painelPrincipal } from '../fronteira/api/ClienteApi';

/** Quantas ocorrências (as mais recentes) aparecem no mapa do painel. */
const NO_MAPA = 100;

/**
 * CONTROLE do Painel principal do gestor (UC15 Acessar painel principal, SD15 / VCP15).
 *
 * 1    solicitaAcessarPainelPrincipal()    ← a tela abre (ou "Atualizar")
 * 1.1  processaAcessarPainelPrincipal()    → GET /painel: totais por status e categoria + recentes
 *      (+ o "pequeno mapa de Manaus" do protótipo: as 100 mais recentes pelo SD12, GET /ocorrencias)
 */
export function usePainelPrincipalControle() {
  const [painel, setPainel] = useState<PainelPrincipal | null>(null);
  const [noMapa, setNoMapa] = useState<OcorrenciaPrefeitura[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [resumo, mapa] = await Promise.all([painelPrincipal(), listarOcorrencias({}, 1, NO_MAPA)]);
      setPainel(resumo);
      setNoMapa(mapa);
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : 'Não foi possível carregar o painel.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return { painel, noMapa, carregando, erro, recarregar: () => void carregar() };
}
