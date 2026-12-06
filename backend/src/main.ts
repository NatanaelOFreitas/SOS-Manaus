import { PrismaClient } from '@prisma/client';
import type { SignOptions } from 'jsonwebtoken';
import { configurarApp } from './configurar-app';
import { JwtEmissorToken } from './modulos/usuarios/infraestrutura/jwt-emissor-token';
import { PrismaUsuarioRepositorio } from './modulos/usuarios/infraestrutura/prisma-usuario.repositorio';
import { DiscoArmazenadorFotos } from './modulos/ocorrencias/infraestrutura/disco-armazenador-fotos';
import { LogNotificador } from './modulos/ocorrencias/infraestrutura/log-notificador';
import { PrismaNotificacaoRepositorio } from './modulos/ocorrencias/infraestrutura/prisma-notificacao.repositorio';
import { PrismaOcorrenciaRepositorio } from './modulos/ocorrencias/infraestrutura/prisma-ocorrencia.repositorio';

/** Ponto de entrada: cria a infraestrutura real (PostgreSQL e JWT) e sobe a API. */
async function iniciar() {
  const segredo = process.env.JWT_SECRET;
  if (!segredo) throw new Error('Defina JWT_SECRET no ambiente da API.');

  const prisma = new PrismaClient();
  await prisma.$connect();

  const validade = (process.env.JWT_EXPIRES_IN || '7d') as SignOptions['expiresIn'];
  // Pasta das fotos das ocorrências (no Docker, um volume montado em /app/uploads/fotos)
  const diretorioFotos = process.env.FOTOS_DIR || 'uploads/fotos';

  const app = configurarApp({
    usuarios: new PrismaUsuarioRepositorio(prisma),
    tokens: new JwtEmissorToken(segredo, validade),
    ocorrencias: new PrismaOcorrenciaRepositorio(prisma),
    fotos: new DiscoArmazenadorFotos(diretorioFotos),
    notificacoes: new PrismaNotificacaoRepositorio(prisma),
    notificador: new LogNotificador(), // ADR-11: trocar por um notificador FCM
    diretorioFotos,
    // SD17 pela tela de cadastro do painel: sem este código, só um administrador logado cria outro
    codigoCadastroAdministrador: process.env.ADMIN_CODIGO_CADASTRO,
  });
  const porta = Number(process.env.PORT ?? 3000);
  app.listen(porta, '0.0.0.0', () => console.log(`API SOS Manaus rodando na porta ${porta}`));
}

iniciar().catch((erro: unknown) => {
  console.error(erro);
  process.exitCode = 1;
});
