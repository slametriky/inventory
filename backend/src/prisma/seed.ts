import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient, UserRole } from '../generated/prisma/client.js';

async function main(): Promise<void> {
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const adapter = new PrismaMariaDb(databaseUrl);
  const prisma = new PrismaClient({ adapter });
  const passwordHasher = new PasswordHasher();

  try {
    const [adminPassword, staffPassword] = await Promise.all([
      passwordHasher.hash('Admin123!'),
      passwordHasher.hash('Staff123!'),
    ]);

    await prisma.user.upsert({
      where: { email: 'admin@gmail.com' },
      update: { name: 'Administrator', role: UserRole.ADMIN },
      create: {
        name: 'Administrator',
        email: 'admin@gmail.com',
        password: adminPassword,
        role: UserRole.ADMIN,
      },
    });

    await prisma.user.upsert({
      where: { email: 'staff@gmail.com' },
      update: { name: 'Staff Gudang', role: UserRole.STAFF },
      create: {
        name: 'Staff Gudang',
        email: 'staff@gmail.com',
        password: staffPassword,
        role: UserRole.STAFF,
      },
    });

    await prisma.category.upsert({
      where: { name: 'Elektronik' },
      update: {},
      create: { name: 'Elektronik' },
    });

    await prisma.category.upsert({
      where: { name: 'Kemasan & Label' },
      update: {},
      create: { name: 'Kemasan & Label' },
    });

    await prisma.category.upsert({
      where: { name: 'Perlengkapan Gudang' },
      update: {},
      create: { name: 'Perlengkapan Gudang' },
    });

    console.log('Seed completed successfully.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
