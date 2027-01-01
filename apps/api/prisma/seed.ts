// Demo data for local and test databases. Safe to run more than once.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const url = process.env.DATABASE_URL;
const password = process.env.SEED_PASSWORD;

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to seed a production environment');
}
if (!url) throw new Error('DATABASE_URL is required');
if (!password || password.length < 12) {
  throw new Error('SEED_PASSWORD is required (at least 12 characters)');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});

async function main(seedPassword: string) {
  const passwordHash = await argon2.hash(seedPassword);

  const user = (email: string, role: 'SUPERADMIN' | 'STORE_OWNER') =>
    prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, role, passwordHash },
    });

  await user('admin@example.com', 'SUPERADMIN');
  const ownerA = await user('owner-a@example.com', 'STORE_OWNER');
  const ownerB = await user('owner-b@example.com', 'STORE_OWNER');

  // Two stores with different owners, for cross-tenant tests.
  const storeA = await prisma.store.upsert({
    where: { id: 'seed-store-a' },
    update: {},
    create: {
      id: 'seed-store-a',
      ownerId: ownerA.id,
      name: 'Demo Shopify Store',
      platform: 'SHOPIFY',
      domain: 'demo-a.example.com',
      isActive: true,
      aiEnabled: true,
    },
  });
  const storeB = await prisma.store.upsert({
    where: { id: 'seed-store-b' },
    update: {},
    create: {
      id: 'seed-store-b',
      ownerId: ownerB.id,
      name: 'Demo Woo Store',
      platform: 'WOOCOMMERCE',
      domain: 'demo-b.example.com',
    },
  });

  await prisma.storeAddon.upsert({
    where: { storeId_addon: { storeId: storeA.id, addon: 'DROPSHIPPING' } },
    update: {},
    create: {
      storeId: storeA.id,
      addon: 'DROPSHIPPING',
      tier: 'LITE',
      isActive: true,
    },
  });

  await prisma.storeKnowledge.upsert({
    where: { id: 'seed-faq-a' },
    update: {},
    create: {
      id: 'seed-faq-a',
      storeId: storeA.id,
      title: 'Shipping time',
      content: 'Orders ship within 3 business days.',
    },
  });

  const logs = [
    {
      id: 'seed-log-a',
      storeId: storeA.id,
      platform: storeA.platform,
      status: 'ESCALATED' as const,
      summary: 'Refund request',
      customerMessage: 'I want a refund.',
      reason: 'Refunds need a person',
    },
    {
      id: 'seed-log-b',
      storeId: storeB.id,
      platform: storeB.platform,
      status: 'SKIPPED' as const,
      summary: 'Cart reminder not sent',
      reason: 'Kill Switch is off',
    },
  ];
  for (const log of logs) {
    await prisma.supportLog.upsert({
      where: { id: log.id },
      update: {},
      create: log,
    });
  }

  console.log('Seed complete');
}

try {
  await main(password);
} finally {
  await prisma.$disconnect();
}
