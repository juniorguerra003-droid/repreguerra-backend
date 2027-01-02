import dotenv from 'dotenv';
dotenv.config();
import prisma from './src/config/prisma';
import { hashPassword } from './src/utils/hash';

async function seedAdmin() {
  const email = process.env.ADMIN_INITIAL_EMAIL?.trim().toLowerCase();
  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim();

  if (!email || !initialPassword || initialPassword.length < 10) {
    console.error(
      'Defina ADMIN_INITIAL_EMAIL y ADMIN_INITIAL_PASSWORD (mínimo 10 caracteres) en variables de entorno antes de ejecutar seedAdmin.'
    );
    process.exit(1);
  }

  try {
    const passwordHash = await hashPassword(initialPassword);

    const admin = await prisma.user.upsert({
      where: { email },
      update: {
        rol: 'SUPER_ADMIN',
        password_hash: passwordHash,
        activo: true,
      },
      create: {
        nombre_completo: 'Administrador Principal',
        tipo_documento: 'DNI',
        num_documento: '00000000',
        email,
        password_hash: passwordHash,
        rol: 'SUPER_ADMIN',
        telefono: '999999999',
      },
    });

    console.log('Usuario SUPER_ADMIN configurado para:', admin.email);
  } catch (error) {
    console.error('Error configurando usuario administrador:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedAdmin();
