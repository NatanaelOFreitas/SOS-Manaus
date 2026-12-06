/**
 * FRONTEIRA com a API SOS Manaus (HTTP).
 *
 * É o único lugar do painel que conhece URLs, cabeçalhos e JSON. Os controles
 * chamam as funções abaixo e recebem objetos das entidades ou um ErroApi.
 * Cada função indica a rota e o diagrama de sequência que ela aciona na API.
 */
import type { FiltrosOcorrencia, OcorrenciaPrefeitura, PainelPrincipal, StatusOcorrencia } from '../../entidade/Ocorrencia';
import type { Perfil, UsuarioAdministracao, UsuarioPublico } from '../../entidade/Usuario';

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
/** Página de download do app do cidadão (container `mobile` do docker-compose). */
export const APP_URL = import.meta.env.VITE_APP_URL ?? 'http://localhost:8081';

/** Falha devolvida pela API (status HTTP + `codigo` do erro de domínio) ou falta de conexão (status 0). */
export class ErroApi extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly codigo?: string,
  ) {
    super(message);
  }
}

let tokenAtual: string | null = null;
let aoExpirarSessao: (() => void) | null = null;

/** Chamado pelo SessaoControle ao abrir/fechar a sessão (SD01). */
export function definirToken(token: string | null): void {
  tokenAtual = token;
}

/** Chamado pelo SessaoControle: o que fazer quando a API recusar o token (401). */
export function aoSessaoExpirar(callback: (() => void) | null): void {
  aoExpirarSessao = callback;
}

async function requisicao<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(tokenAtual ? { Authorization: `Bearer ${tokenAtual}` } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroApi(0, 'Não foi possível falar com o servidor. Confira se a API está no ar e tente de novo.');
  }

  const texto = await resposta.text();
  let dados: unknown = null;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    dados = null;
  }

  if (!resposta.ok) {
    const erro = (dados ?? {}) as { message?: string; codigo?: string };
    if (resposta.status === 401 && tokenAtual && caminho !== '/auth/login') aoExpirarSessao?.();
    const mensagem =
      resposta.status === 429
        ? 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'
        : (erro.message ?? 'Algo deu errado. Tente novamente.');
    throw new ErroApi(resposta.status, mensagem, erro.codigo);
  }
  return dados as T;
}

const consulta = (parametros: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== '') p.set(chave, String(valor));
  }
  const texto = p.toString();
  return texto ? `?${texto}` : '';
};

/** Foto da ocorrência: a API devolve o caminho (/fotos/...), servido por ela mesma. */
export function urlDaFoto(foto: string): string {
  return /^(https?:|data:)/.test(foto) ? foto : `${API_URL}${foto.startsWith('/') ? '' : '/'}${foto}`;
}

export interface SessaoAberta {
  accessToken: string;
  usuario: UsuarioPublico;
}

// ------------------------------------------------------------- F-USUÁRIO (API)

/** SD01 – POST /auth/login com o canal do painel. Cidadão recebe 403 CANAL_NAO_PERMITIDO. */
export function login(email: string, senha: string): Promise<SessaoAberta> {
  return requisicao('POST', '/auth/login', { email: email.trim(), senha, canal: 'PAINEL_PREFEITURA' });
}

/** SD01 – GET /auth/me: restaura a sessão guardada no navegador. */
export function usuarioLogado(): Promise<UsuarioPublico> {
  return requisicao('GET', '/auth/me');
}

/** SD03 / VCP03 buscarUsuario() – GET /usuarios. */
export function listarUsuarios(filtro: { busca?: string; perfil?: Perfil; pagina: number; limite: number }): Promise<UsuarioAdministracao[]> {
  return requisicao('GET', `/usuarios${consulta(filtro)}`);
}

/** SD03 1.1.1.1 confirmarDelete(confirmacao) – DELETE /usuarios/:id?confirmacao=true. */
export function removerUsuario(id: string): Promise<{ message: string }> {
  return requisicao('DELETE', `/usuarios/${encodeURIComponent(id)}?confirmacao=true`);
}

// -------------------------------------------------------- F-ADMINISTRADOR (API)

interface DadosConta {
  nome: string;
  email: string;
  senha: string;
}

/** SD02 – POST /gestores. */
export function cadastrarGestor(dados: DadosConta): Promise<{ message: string; usuario: UsuarioPublico }> {
  return requisicao('POST', '/gestores', dados);
}

/** SD17 – POST /administradores (administrador logado cadastra outro). */
export function cadastrarAdministrador(dados: DadosConta): Promise<{ message: string; usuario: UsuarioPublico }> {
  return requisicao('POST', '/administradores', dados);
}

/** Tela de cadastro do painel (SD17 pelo próprio administrador) – POST /auth/cadastro-painel. */
export function cadastrarNoPainel(dados: DadosConta & { perfil: Perfil; codigoAcesso: string }): Promise<SessaoAberta> {
  return requisicao('POST', '/auth/cadastro-painel', dados);
}

// ---------------------------------------------------------- F-OCORRÊNCIA (API)

/** SD12 – GET /ocorrencias com os filtros da RN07 (o administrador localiza a ocorrência). */
export function listarOcorrencias(filtros: FiltrosOcorrencia, pagina: number, limite: number): Promise<OcorrenciaPrefeitura[]> {
  return requisicao('GET', `/ocorrencias${consulta({ ...filtros, pagina, limite })}`);
}

/** SD14 – GET /ocorrencias/busca?protocolo=. */
export function buscarProtocolo(protocolo: string): Promise<OcorrenciaPrefeitura[]> {
  return requisicao('GET', `/ocorrencias/busca${consulta({ protocolo: protocolo.trim() })}`);
}

/** SD16 1.1.1.1 confirmarDelete() – DELETE /ocorrencias/:id?confirmacao=true. */
export function removerOcorrencia(id: string): Promise<{ message: string }> {
  return requisicao('DELETE', `/ocorrencias/${encodeURIComponent(id)}?confirmacao=true`);
}

/** SD15 – GET /painel: totais por status e categoria + ocorrências recentes (Gestor Público). */
export function painelPrincipal(): Promise<PainelPrincipal> {
  return requisicao('GET', '/painel');
}

/**
 * SD13 – PATCH /ocorrencias/:id: muda o status (setas do Diagrama de Estados) e/ou a observação interna.
 * `observacaoInterna: null` apaga a observação; ausente, mantém.
 */
export function atualizarOcorrencia(
  id: string,
  alteracao: { status?: StatusOcorrencia; observacaoInterna?: string | null },
): Promise<{ message: string; ocorrencia: OcorrenciaPrefeitura }> {
  return requisicao('PATCH', `/ocorrencias/${encodeURIComponent(id)}`, alteracao);
}

/** GET /health (rodapé das telas de login e cadastro). */
export async function apiNoAr(): Promise<boolean> {
  try {
    return (await fetch(`${API_URL}/health`)).ok;
  } catch {
    return false;
  }
}
