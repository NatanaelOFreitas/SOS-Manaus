import { PrismaClient } from '@prisma/client';
import type { SignOptions } from 'jsonwebtoken';
import { configurarApp } from './configurar-app';
import { JwtEmissorToken } from './modulos/autenticacao/infraestrutura/jwt-emissor-token';
import { PrismaUsuarioRepositorio } from './modulos/autenticacao/infraestrutura/prisma-usuario.repositorio';

async function iniciar() {
  const segredo = process.env.JWT_SECRET;
  if (!segredo) throw new Error('Defina JWT_SECRET no ambiente da API.');

  const prisma = new PrismaClient();
  await prisma.$connect();

  const validade = process.env.JWT_EXPIRES_IN as SignOptions['expiresIn'];
  const app = configurarApp(new PrismaUsuarioRepositorio(prisma), new JwtEmissorToken(segredo, validade));
  const porta = Number(process.env.PORT ?? 3000);
  app.listen(porta, '0.0.0.0', () => console.log(`API SOS Manaus rodando na porta ${porta}`));
}

iniciar().catch((erro: unknown) => {
  console.error(erro);
  process.exitCode = 1;
});
