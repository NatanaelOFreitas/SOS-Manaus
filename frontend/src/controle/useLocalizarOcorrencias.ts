import { useCallback, useEffect, useRef, useState } from 'react';
import { FiltrosOcorrencia, OcorrenciaPrefeitura, pareceProtocolo } from '../entidade/Ocorrencia';
import { buscarProtocolo, ErroApi, listarOcorrencias } from '../fronteira/api/ClienteApi';

/**
 * CONTROLE compartilhado pelas listas de ocorrências do painel (gestor e administrador).
 *
 * SD12 – 1.1 processaVisualizarOcorrenciasPrefeitura() com os filtros da RN07 → GET /ocorrencias
 * SD14 – 1.1 processaBuscarProtocolo(protocolo)                             → GET /ocorrencias/busca
 */
export function useLocalizarOcorrencias(porPagina = 20) {
  const [filtros, setFiltros] = useState<FiltrosOcorrencia>({});
  const [protocolo, setProtocolo] = useState('');
  /** Protocolo que está sendo pesquisado (SD14); null = lista com filtros (SD12). */
  const [protocoloBuscado, setProtocoloBuscado] = useState<string | null>(null);
  const [ocorrencias, setOcorrencias] = useState<OcorrenciaPrefeitura[]>([]);
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [erroProtocolo, setErroProtocolo] = useState<string | null>(null);
  const pedidoAtual = useRef(0);

  const carregar = useCallback(
    async (paginaDesejada: number) => {
      const pedido = ++pedidoAtual.current;
      setCarregando(true);
      setErro(null);
      try {
        const lista = protocoloBuscado
          ? await buscarProtocolo(protocoloBuscado) // SD14
          : await listarOcorrencias(filtros, paginaDesejada, porPagina); // SD12
        if (pedido !== pedidoAtual.current) return; // resposta de uma busca antiga
        setOcorrencias((atuais) => (paginaDesejada === 1 ? lista : [...atuais, ...lista]));
        setPagina(paginaDesejada);
        setTemMais(!protocoloBuscado && lista.length === porPagina);
      } catch (e) {
        if (pedido === pedidoAtual.current) setErro(e instanceof ErroApi ? e.message : 'Não foi possível carregar as ocorrências.');
      } finally {
        if (pedido === pedidoAtual.current) setCarregando(false);
      }
    },
    [filtros, protocoloBuscado, porPagina],
  );

  // O bairro é digitado: espera a pessoa parar de digitar antes de buscar.
  useEffect(() => {
    const espera = setTimeout(() => void carregar(1), filtros.bairro ? 350 : 0);
    return () => clearTimeout(espera);
  }, [carregar, filtros.bairro]);

  const alterarFiltro = <K extends keyof FiltrosOcorrencia>(campo: K, valor: FiltrosOcorrencia[K] | undefined) =>
    setFiltros((f) => {
      const novo = { ...f };
      if (valor === undefined || valor === '') delete novo[campo];
      else novo[campo] = valor;
      return novo;
    });

  /** SD14: pesquisa pelo protocolo digitado. */
  const pesquisarProtocolo = () => {
    const texto = protocolo.trim();
    if (!texto) {
      setProtocoloBuscado(null);
      setErroProtocolo(null);
      return;
    }
    if (!pareceProtocolo(texto)) {
      setErroProtocolo('Use o formato SOS-2026-00042.');
      return;
    }
    setErroProtocolo(null);
    setProtocoloBuscado(texto.replace(/^#/, '').toUpperCase());
  };

  const limparProtocolo = () => {
    setProtocolo('');
    setErroProtocolo(null);
    setProtocoloBuscado(null);
  };

  return {
    filtros,
    alterarFiltro,
    limparFiltros: () => setFiltros({}),
    protocolo,
    setProtocolo,
    protocoloBuscado,
    pesquisarProtocolo,
    limparProtocolo,
    erroProtocolo,
    ocorrencias,
    setOcorrencias,
    carregando,
    erro,
    temMais,
    carregarMais: () => void carregar(pagina + 1),
    recarregar: () => void carregar(1),
  };
}
