/**
 * FRONTEIRA: validação do FORMATO dos dados que chegam pelas rotas HTTP.
 * Regras de negócio (login repetido, perfil, telefone) ficam nas entidades.
 */

const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lê o corpo JSON aceitando apenas os campos listados. Campos extras invalidam o pedido. */
export function lerCorpo(corpo: unknown, camposPermitidos: readonly string[]): Record<string, unknown> | null {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return null;
  if (Object.keys(corpo).some((campo) => !camposPermitidos.includes(campo))) return null;
  return corpo as Record<string, unknown>;
}

/** Atributo `login` de E-USUÁRIO: precisa ser um e-mail. */
export function lerEmail(valor: unknown): string | null {
  return typeof valor === 'string' && formatoEmail.test(valor.trim()) ? valor.trim().toLowerCase() : null;
}

/** Atributo `senha` de E-USUÁRIO: de 6 caracteres até o limite de 72 bytes do bcrypt. */
export function lerSenha(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  if ([...valor].length < 6 || Buffer.byteLength(valor, 'utf8') > 72) return null;
  return valor;
}

/** Atributo `nome` de E-USUÁRIO: texto não vazio, até 120 caracteres. */
export function lerNome(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const nome = valor.trim();
  return nome && nome.length <= 120 ? nome : null;
}

/** Atributo `telefone` de E-CIDADÃO: texto (a entidade confere os dígitos) ou null para apagar. */
export function lerTelefone(valor: unknown): string | null | undefined | false {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  return typeof valor === 'string' ? valor : false;
}
