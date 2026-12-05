/**
 * ENTIDADE E-USUÁRIO no painel (Diagrama de Classes de Entidades).
 *
 * Espelha o que a API devolve (UsuarioPublico) e guarda as regras que a tela
 * usa antes de chamar a API: quem pode entrar no painel (SD01) e o formato
 * dos dados de cadastro (SD02, SD17). A API confere tudo de novo.
 */

/** Atributo `tipoUsuario` de E-USUÁRIO (atores do Diagrama de Casos de Uso). */
export type Perfil = 'CIDADAO' | 'GESTOR' | 'ADMINISTRADOR';

export const ROTULO_PERFIL: Record<Perfil, string> = {
  CIDADAO: 'Cidadão',
  GESTOR: 'Gestor público',
  ADMINISTRADOR: 'Administrador',
};

/** Conta como a API devolve no login (SD01) e no cadastro (SD02 / SD17). */
export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  telefone?: string;
}

/** Conta na lista do administrador (SD03 / VCP03 buscarUsuario()). */
export interface UsuarioAdministracao extends UsuarioPublico {
  criadoEm: string;
}

/** SD01: o painel da prefeitura é o canal do Gestor Público e do Administrador. */
export function podeUsarPainel(perfil: Perfil): boolean {
  return perfil === 'GESTOR' || perfil === 'ADMINISTRADOR';
}

/** Iniciais para o avatar ("Maria Silva" → "MS"). */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const primeira = partes[0][0] ?? '';
  const ultima = partes.length > 1 ? (partes[partes.length - 1][0] ?? '') : '';
  return (primeira + ultima).toUpperCase();
}

/** Telefone com máscara: 92991234567 → (92) 99123-4567. */
export function telefoneFormatado(telefone?: string): string {
  const d = (telefone ?? '').replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return telefone ?? '';
}

// ----------------------------------------------------------------- validação

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Mesma regra da API: de 6 caracteres até 72 bytes (limite do bcrypt). */
export const SENHA_MINIMA = 6;

/** SD01 1: acesso(login, senha). */
export interface Credenciais {
  email: string;
  senha: string;
}

export type ErrosCredenciais = Partial<Record<keyof Credenciais, string>>;

export function validarCredenciais(c: Credenciais): ErrosCredenciais {
  const erros: ErrosCredenciais = {};
  if (!FORMATO_EMAIL.test(c.email.trim())) erros.email = 'Informe um e-mail válido.';
  if (c.senha.length < SENHA_MINIMA) erros.senha = `A senha tem pelo menos ${SENHA_MINIMA} caracteres.`;
  return erros;
}

/** SD02 / SD17 1: inserirCadastroGestor / inserirCadastroAdministrador(login, senha, tipoUsuario). */
export interface NovaConta {
  nome: string;
  email: string;
  senha: string;
  confirmacaoSenha: string;
}

export type ErrosNovaConta = Partial<Record<keyof NovaConta, string>>;

export function validarNovaConta(c: NovaConta): ErrosNovaConta {
  const erros: ErrosNovaConta = {};
  const nome = c.nome.trim();
  if (!nome) erros.nome = 'Informe o nome.';
  else if (nome.length > 120) erros.nome = 'Use no máximo 120 caracteres.';
  if (!FORMATO_EMAIL.test(c.email.trim())) erros.email = 'Informe um e-mail válido.';
  if ([...c.senha].length < SENHA_MINIMA) erros.senha = `Use pelo menos ${SENHA_MINIMA} caracteres.`;
  else if (new TextEncoder().encode(c.senha).length > 72) erros.senha = 'Senha longa demais.';
  if (c.confirmacaoSenha !== c.senha) erros.confirmacaoSenha = 'As senhas não conferem.';
  return erros;
}

export function semErros(erros: object): boolean {
  return Object.keys(erros).length === 0;
}
