import { PrismaClient, UserRole } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@tienda.local').toLowerCase().trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin1234!ChangeMe';
  const adminName = process.env.SEED_ADMIN_NAME || 'Super Administrador';

  const passwordHash = await argon2.hash(adminPassword, {
    type: argon2.argon2id,
  });

  // 1. Super Administrador inicial (idempotente)
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      fullName: adminName,
      role: UserRole.SUPER_ADMIN,
      isActive: true,
      mustChangePassword: false,
    },
  });

  // 2. Planes de alojamiento base en BOB (idempotentes)
  const plans = [
    {
      name: 'Plan Emprendedor (Básico)',
      slug: 'plan-basico',
      description: 'Ideal para pequeñas tiendas que inician su catálogo online.',
      priceCents: 4900, // Bs 49.00
      currency: 'BOB',
      durationDays: 30,
      maxProducts: 15,
      maxImagesPerProduct: 2,
      allowCustomTheme: false,
      isFeatured: false,
      isActive: true,
    },
    {
      name: 'Plan Crecimiento (Pro)',
      slug: 'plan-pro',
      description: 'Amplía tu catálogo, personaliza el estilo de tu tienda y destaca en portada.',
      priceCents: 11900, // Bs 119.00
      currency: 'BOB',
      durationDays: 30,
      maxProducts: 80,
      maxImagesPerProduct: 5,
      allowCustomTheme: true,
      isFeatured: true,
      isActive: true,
    },
    {
      name: 'Plan Negocio Anual',
      slug: 'plan-anual',
      description: 'Máxima capacidad con ahorro anual y posicionamiento destacado.',
      priceCents: 99000, // Bs 990.00
      currency: 'BOB',
      durationDays: 365,
      maxProducts: 250,
      maxImagesPerProduct: 6,
      allowCustomTheme: true,
      isFeatured: true,
      isActive: true,
    },
  ];

  for (const plan of plans) {
    await prisma.hostingPlan.upsert({
      where: { slug: plan.slug },
      update: {},
      create: plan,
    });
  }

  // 3. Categorías globales base
  const globalCategories = [
    { name: 'Ropa y Moda', slug: 'ropa-y-moda' },
    { name: 'Tecnología y Accesorios', slug: 'tecnologia-y-accesorios' },
    { name: 'Hogar y Decoración', slug: 'hogar-y-decoracion' },
    { name: 'Alimentos y Repostería', slug: 'alimentos-y-reposteria' },
    { name: 'Salud y Belleza', slug: 'salud-y-belleza' },
    { name: 'Deportes y Aire Libre', slug: 'deportes-y-aire-libre' },
    { name: 'Artesanías y Regalos', slug: 'artesanias-y-regalos' },
  ];

  for (const cat of globalCategories) {
    const existing = await prisma.category.findFirst({
      where: { slug: cat.slug, isGlobal: true, storeId: null },
    });
    if (!existing) {
      await prisma.category.create({
        data: {
          name: cat.name,
          slug: cat.slug,
          isGlobal: true,
          storeId: null,
        },
      });
    }
  }

  console.log(`Seed completado: Super Admin (${adminEmail}), ${plans.length} planes y ${globalCategories.length} categorías globales.`);
}

main()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
