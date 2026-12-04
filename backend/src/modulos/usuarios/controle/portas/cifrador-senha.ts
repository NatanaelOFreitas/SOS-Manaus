/**
 * Porta usada pelos controles para lidar com senhas.
 *
 * SD01 1.1.1 (conferir a senha) e SD02/SD04/SD17 (guardar a senha da conta
 * nova). O controle não sabe que o algoritmo é bcrypt; a implementação está
 * em `infraestrutura/bcrypt-cifrador-senha.ts`.
 */
export abstract class CifradorSenha {
  abstract cifrar(senha: string): Promise<string>;
  abstract comparar(senha: string, hash: string): Promise<boolean>;
}
