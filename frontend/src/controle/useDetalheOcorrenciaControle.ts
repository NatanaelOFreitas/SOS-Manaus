import { useCallback, useEffect, useState } from 'react';
import { OcorrenciaPrefeitura, StatusOcorrencia, TRANSICOES } from '../entidade/Ocorrencia';
import { atualizarOcorrencia, buscarProtocolo, ErroApi } from '../fronteira/api/ClienteApi';

/**
 * CONTROLE da tela "Detalhes da ocorrência" do gestor.
 *
 * Abrir:      SD14 1.1 processaBuscarProtocolo(protocolo) → GET /ocorrencias/busca?protocolo=
 * Atualizar:  SD13 – Atualizar ocorrência (VCP13)
 *   1     solicitaAtualizarOcorrencia(status)      ← botão "Atualizar ocorrência"
 *   1.1   processaAtualizarOcorrencias(status)     → PATCH /ocorrencias/:id
 *   1.1.1 atualizarOcorrencia(status)              → a API aplica o Diagrama de Estados e
 *                                                    notifica quem acompanha (SD10)
 * O gestor só pode escolher as setas que saem do status atual (TRANSICOES).
 */
export function useDetalheOcorrenciaControle(protocolo: string) {
  const [ocorrencia, setOcorrencia] = useState<OcorrenciaPrefeitura | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [novoStatus, setNovoStatus] = useState<StatusOcorrencia | null>(null);
  const [observacao, setObservacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const preencher = (o: OcorrenciaPrefeitura) => {
    setOcorrencia(o);
    setNovoStatus(null);
    setObservacao(o.observacaoInterna ?? '');
  };

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [encontrada] = await buscarProtocolo(protocolo);
      if (encontrada) preencher(encontrada);
      else {
        setOcorrencia(null);
        setErro(`Nenhuma ocorrência com o protocolo ${protocolo}.`);
      }
    } catch (e) {
      setErro(e instanceof ErroApi ? e.message : 'Não foi possível abrir a ocorrência.');
    } finally {
      setCarregando(false);
    }
  }, [protocolo]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const proximos = ocorrencia ? TRANSICOES[ocorrencia.status] : [];
  const observacaoMudou = !!ocorrencia && observacao.trim() !== (ocorrencia.observacaoInterna ?? '');
  const podeSalvar = !!ocorrencia && (novoStatus !== null || observacaoMudou) && observacao.length <= 1000;

  /** 1 solicitaAtualizarOcorrencia(status) → 1.1 processaAtualizarOcorrencias(status). */
  async function atualizar() {
    if (!ocorrencia || !podeSalvar) return;
    setSalvando(true);
    setErroSalvar(null);
    try {
      const resposta = await atualizarOcorrencia(ocorrencia.id, {
        ...(novoStatus ? { status: novoStatus } : {}),
        ...(observacaoMudou ? { observacaoInterna: observacao.trim() || null } : {}),
      });
      preencher(resposta.ocorrencia);
      setMensagem(
        novoStatus
          ? `Status alterado para "${resposta.ocorrencia.rotuloStatus}". Quem acompanha a ocorrência foi notificado.`
          : 'Observação interna salva.',
      );
    } catch (e) {
      setErroSalvar(e instanceof ErroApi ? e.message : 'Não foi possível atualizar a ocorrência.');
      // 409: outra pessoa pode ter mudado o status. Recarrega para mostrar o atual.
      if (e instanceof ErroApi && e.codigo === 'TRANSICAO_STATUS_INVALIDA') void carregar();
    } finally {
      setSalvando(false);
    }
  }

  return {
    ocorrencia,
    carregando,
    erro,
    recarregar: () => void carregar(),
    proximos,
    novoStatus,
    escolherStatus: (s: StatusOcorrencia | null) => {
      setNovoStatus(s);
      setErroSalvar(null);
    },
    observacao,
    alterarObservacao: (texto: string) => {
      setObservacao(texto);
      setErroSalvar(null);
    },
    podeSalvar,
    salvando,
    erroSalvar,
    atualizar,
    mensagem,
    limparMensagem: () => setMensagem(null),
  };
}
