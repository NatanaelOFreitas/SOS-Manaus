import { useState } from 'react';
import { OcorrenciaPrefeitura } from '../entidade/Ocorrencia';
import { ErroApi, removerOcorrencia } from '../fronteira/api/ClienteApi';
import { useLocalizarOcorrencias } from './useLocalizarOcorrencias';

/**
 * CONTROLE da tela "Ocorrências" do administrador (UC16 Remover ocorrências, SD16 / VCP16).
 *
 * Antes de remover, o administrador localiza a ocorrência (useLocalizarOcorrencias: SD12 filtros e SD14 protocolo).
 * Depois, o SD16:
 *   1        solicitaRemoverOcorrencias()   ← botão "Remover"
 *   1.1.1    solicitaDelete()               → abre a confirmação
 *   1.1.1.1  confirmarDelete()              → DELETE /ocorrencias/:id?confirmacao=true (remoção lógica)
 *   1.1.1.1.2 mensagemDelete()              → aviso "Ocorrência removida com sucesso."
 */
export function useOcorrenciasControle() {
  const lista = useLocalizarOcorrencias(20);
  const [paraRemover, setParaRemover] = useState<OcorrenciaPrefeitura | null>(null);
  const [removendo, setRemovendo] = useState(false);
  const [erroRemocao, setErroRemocao] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  /** 1.1.1 solicitaDelete(): só abre a confirmação. */
  const solicitarRemocao = (ocorrencia: OcorrenciaPrefeitura) => {
    setErroRemocao(null);
    setParaRemover(ocorrencia);
  };

  /** 1.1.1.1 confirmarDelete() → 1.1.1.1.2 mensagemDelete(). */
  async function confirmarRemocao() {
    if (!paraRemover) return;
    setRemovendo(true);
    setErroRemocao(null);
    try {
      const resposta = await removerOcorrencia(paraRemover.id);
      lista.setOcorrencias((atuais) => atuais.filter((o) => o.id !== paraRemover.id));
      setMensagem(resposta.message ?? 'Ocorrência removida com sucesso.');
      setParaRemover(null);
    } catch (e) {
      setErroRemocao(e instanceof ErroApi ? e.message : 'Não foi possível remover a ocorrência.');
    } finally {
      setRemovendo(false);
    }
  }

  return {
    ...lista,
    paraRemover,
    solicitarRemocao,
    cancelarRemocao: () => setParaRemover(null),
    confirmarRemocao,
    removendo,
    erroRemocao,
    mensagem,
    limparMensagem: () => setMensagem(null),
  };
}
