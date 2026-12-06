import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { podeUsarPainel, UsuarioPublico } from '../entidade/Usuario';
import { aoSessaoExpirar, definirToken, ErroApi, SessaoAberta, usuarioLogado } from '../fronteira/api/ClienteApi';

/**
 * CONTROLE da sessão do painel (C-USUÁRIO do lado do cliente, SD01 – Login).
 *
 * Guarda quem está logado, o token (no localStorage, para sobreviver ao F5) e
 * decide para qual tela cada perfil vai depois do 1.1.2 acesso():
 *   ADMINISTRADOR → painel do administrador (UC02, UC03, UC16, UC17)
 *   GESTOR        → painel do gestor (UC12–UC15)
 *   CIDADÃO       → nunca fica logado aqui: a API recusa (1.1.3 acessoNegado) e a tela manda para o app.
 */

const CHAVE_TOKEN = 'sos-manaus-painel:token';

interface EstadoSessao {
  /** true enquanto confere o token salvo (GET /auth/me). */
  restaurando: boolean;
  usuario: UsuarioPublico | null;
  /** Mensagem para a tela de login (ex.: sessão expirada). */
  aviso: string | null;
  /** SD01 1.1.2 acesso(): guarda a sessão devolvida pelo login ou pelo cadastro. */
  abrir: (sessao: SessaoAberta) => void;
  sair: (aviso?: string) => void;
  limparAviso: () => void;
}

const ContextoSessao = createContext<EstadoSessao | null>(null);

function lerToken(): string | null {
  try {
    return localStorage.getItem(CHAVE_TOKEN);
  } catch {
    return null;
  }
}

function gravarToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(CHAVE_TOKEN, token);
    else localStorage.removeItem(CHAVE_TOKEN);
  } catch {
    // Navegador sem localStorage: a sessão vale só até recarregar a página.
  }
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(null);
  const [restaurando, setRestaurando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  const sair = useCallback((mensagem?: string) => {
    definirToken(null);
    gravarToken(null);
    setUsuario(null);
    setAviso(mensagem ?? null);
  }, []);

  const abrir = useCallback(
    (sessao: SessaoAberta) => {
      // Regra da entidade: só gestor e administrador ficam logados no painel.
      if (!podeUsarPainel(sessao.usuario.perfil)) {
        sair();
        return;
      }
      definirToken(sessao.accessToken);
      gravarToken(sessao.accessToken);
      setAviso(null);
      setUsuario(sessao.usuario);
    },
    [sair],
  );

  // 401 em qualquer chamada: conta removida (SD03) ou token vencido.
  useEffect(() => {
    aoSessaoExpirar(() => sair('Sua sessão terminou. Entre novamente.'));
    return () => aoSessaoExpirar(null);
  }, [sair]);

  // Restaura a sessão salva (SD01: o token ainda vale?)
  useEffect(() => {
    const token = lerToken();
    if (!token) {
      setRestaurando(false);
      return;
    }
    definirToken(token);
    usuarioLogado()
      .then((conta) => (podeUsarPainel(conta.perfil) ? setUsuario(conta) : sair()))
      .catch((erro: unknown) => {
        // Sem conexão: mantém o token e deixa a pessoa tentar de novo pelo login.
        if (erro instanceof ErroApi && erro.status !== 0) sair();
        else {
          definirToken(null);
          setAviso('Não foi possível falar com o servidor.');
        }
      })
      .finally(() => setRestaurando(false));
  }, [sair]);

  const valor = useMemo<EstadoSessao>(
    () => ({ restaurando, usuario, aviso, abrir, sair, limparAviso: () => setAviso(null) }),
    [restaurando, usuario, aviso, abrir, sair],
  );

  return <ContextoSessao.Provider value={valor}>{children}</ContextoSessao.Provider>;
}

export function useSessao(): EstadoSessao {
  const contexto = useContext(ContextoSessao);
  if (!contexto) throw new Error('useSessao precisa estar dentro de <SessaoProvider>.');
  return contexto;
}
