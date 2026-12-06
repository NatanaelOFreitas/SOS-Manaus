import { useCallback, useEffect, useRef, useState } from 'react';
import { Perfil, UsuarioAdministracao } from '../entidade/Usuario';
import { ErroApi, listarUsuarios, removerUsuario } from '../fronteira/api/ClienteApi';

const POR_PAGINA = 25;

/**
 * CONTROLE da tela "Usuários" do administrador (UC03 Remover usuário, SD03 / VCP03).
 *
 * buscarUsuario()                                → GET /usuarios (lista + busca + filtro por perfil)
 * 1      deletarLoginSenha(login, senha)         ← botão "Remover" na linha do usuário
 * 1.1.1  solicitarDelete(confirmacao)            → abre a confirmação (nada é removido ainda)
 * 1.1.1.1 confirmarDelete(confirmacao)           → DELETE /usuarios/:id?confirmacao=true (remoção lógica)
 * 1.1.1.1.2 mensagemDelete()                     → aviso "Usuário removido com sucesso."
 */
export function useUsuariosControle() {
  const [busca, setBusca] = useState('');
  const [perfil, setPerfil] = useState<Perfil | undefined>(undefined);
  const [usuarios, setUsuarios] = useState<UsuarioAdministracao[]>([]);
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [paraRemover, setParaRemover] = useState<UsuarioAdministracao | null>(null);
  const [removendo, setRemovendo] = useState(false);
  const [erroRemocao, setErroRemocao] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const pedidoAtual = useRef(0);

  /** buscarUsuario(): carrega a página pedida (1 = recomeça a lista). */
  const carregar = useCallback(
    async (paginaDesejada: number) => {
      const pedido = ++pedidoAtual.current;
      setCarregando(true);
      setErro(null);
      try {
        const lista = await listarUsuarios({ busca: busca.trim() || undefined, perfil, pagina: paginaDesejada, limite: POR_PAGINA });
        if (pedido !== pedidoAtual.current) return; // chegou resposta de uma busca antiga
        setUsuarios((atuais) => (paginaDesejada === 1 ? lista : [...atuais, ...lista]));
        setPagina(paginaDesejada);
        setTemMais(lista.length === POR_PAGINA);
      } catch (e) {
        if (pedido === pedidoAtual.current) setErro(e instanceof ErroApi ? e.message : 'Não foi possível carregar os usuários.');
      } finally {
        if (pedido === pedidoAtual.current) setCarregando(false);
      }
    },
    [busca, perfil],
  );

  // Recarrega quando a busca (com uma pequena espera enquanto digita) ou o filtro mudam.
  useEffect(() => {
    const espera = setTimeout(() => void carregar(1), busca ? 300 : 0);
    return () => clearTimeout(espera);
  }, [carregar, busca]);

  /** 1.1.1 solicitarDelete(confirmacao): só abre a confirmação. */
  const solicitarRemocao = (usuario: UsuarioAdministracao) => {
    setErroRemocao(null);
    setParaRemover(usuario);
  };

  /** 1.1.1.1 confirmarDelete(confirmacao) → 1.1.1.1.2 mensagemDelete(). */
  async function confirmarRemocao() {
    if (!paraRemover) return;
    setRemovendo(true);
    setErroRemocao(null);
    try {
      const resposta = await removerUsuario(paraRemover.id);
      setUsuarios((lista) => lista.filter((u) => u.id !== paraRemover.id));
      setMensagem(resposta.message ?? 'Usuário removido com sucesso.');
      setParaRemover(null);
    } catch (e) {
      setErroRemocao(e instanceof ErroApi ? e.message : 'Não foi possível remover o usuário.');
    } finally {
      setRemovendo(false);
    }
  }

  return {
    busca,
    setBusca,
    perfil,
    setPerfil,
    usuarios,
    carregando,
    erro,
    temMais,
    carregarMais: () => void carregar(pagina + 1),
    recarregar: () => void carregar(1),
    paraRemover,
    solicitarRemocao,
    cancelarRemocao: () => setParaRemover(null),
    confirmarRemocao,
    removendo,
    erroRemocao,
    mensagem,
    mostrarMensagem: setMensagem,
    limparMensagem: () => setMensagem(null),
  };
}
