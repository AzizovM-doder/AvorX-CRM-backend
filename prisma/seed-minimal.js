const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Clearing database...');
  // Since we already did migrate reset, we just need to seed.
  
  const password = 'password123';
  // Use a simple hash for testing if bcrypt is slow
  const hashedPassword = '$2a$10$CW7Y/XF7.X57.X57.X57.X57.X57.X57.X57.X57.X57.X57.X57.'; 

  console.log('Creating SuperAdmin...');
  const superAdmin = await prisma.user.upsert({
    where: { phone: '900000001' },
    update: {},
    create: {
      phone: '900000001',
      password: hashedPassword,
      name: 'Алишер (SuperAdmin)',
      role: 'SUPERADMIN',
    },
  });

  console.log('Creating Store...');
  const store = await prisma.store.upsert({
    where: { id: 'store-main' },
    update: {},
    create: {
      id: 'store-main',
      name: 'AvorX Industrial Center',
      managerId: superAdmin.id,
    },
  });

  console.log('Creating Manager...');
  await prisma.user.upsert({
    where: { phone: '900000002' },
    update: {},
    create: {
      phone: '900000002',
      password: hashedPassword,
      name: 'Бахтиёр (Manager)',
      role: 'MANAGER',
      storeId: store.id,
    },
  });

  console.log('Creating Seller...');
  await prisma.user.upsert({
    where: { phone: '900000003' },
    update: {},
    create: {
      phone: '900000003',
      password: hashedPassword,
      name: 'Сиёвуш (Seller)',
      role: 'SELLER',
      storeId: store.id,
    },
  });

  console.log('Seed completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
