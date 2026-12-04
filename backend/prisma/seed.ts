import { PrismaClient, Perfil } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // UC17 / SD17 – Cadastrar administrador: no SD17 quem cadastra um administrador é outro
  // administrador logado. O PRIMEIRO administrador não tem quem o cadastre, então ele é
  // provisionado aqui, a partir do .env. Depois disso, novos administradores entram pela
  // rota POST /administradores (F-ADMINISTRADOR) e gestores por POST /gestores (SD02).
  const emailAdministrador = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const senhaAdministrador = process.env.ADMIN_PASSWORD;
  if (!emailAdministrador || !senhaAdministrador || senhaAdministrador.length < 12) {
    throw new Error('Defina ADMIN_EMAIL e ADMIN_PASSWORD (mínimo 12 caracteres) para provisionar o administrador inicial.');
  }

  await prisma.usuario.upsert({
    where: { email: emailAdministrador },
    update: {},
    create: {
      nome: 'Administrador SOS Manaus',
      email: emailAdministrador,
      senhaHash: await bcrypt.hash(senhaAdministrador, 10),
      perfil: Perfil.ADMINISTRADOR,
    },
  });

  // Contas de teste: um cidadão (E-CIDADÃO, SD04) e um gestor (E-GESTOR, SD02).
  const senhaHash = await bcrypt.hash('sos12345', 10);

  await prisma.usuario.upsert({
    where: { email: 'cidadao@sosmanaus.com' },
    update: {},
    create: {
      nome: 'Maria Silva',
      email: 'cidadao@sosmanaus.com',
      senhaHash,
      perfil: Perfil.CIDADAO,
    },
  });

  await prisma.usuario.upsert({
    where: { email: 'gestor@sosmanaus.com' },
    update: {},
    create: {
      nome: 'Gestor Prefeitura',
      email: 'gestor@sosmanaus.com',
      senhaHash,
      perfil: Perfil.GESTOR,
    },
  });

  console.log(`Seed concluído; administrador inicial: ${emailAdministrador}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
