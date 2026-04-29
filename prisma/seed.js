const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🚀 Starting Comprehensive Seed...');

  try {
    const password = 'password123';
    const hashedPassword = await bcrypt.hash(password, 10);

    // 1. Create SuperAdmin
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
    console.log('✅ SuperAdmin created');

    // 2. Create Store
    const store = await prisma.store.upsert({
      where: { id: 'store-main' },
      update: {},
      create: {
        id: 'store-main',
        name: 'AvorX Industrial Center',
        managerId: superAdmin.id,
      },
    });
    console.log('✅ Store created');

    // 3. Create Manager
    const manager = await prisma.user.upsert({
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
    console.log('✅ Manager created');

    // 4. Create Seller
    const seller = await prisma.user.upsert({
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
    console.log('✅ Seller created');

    // 5. Create Customers
    const customers = [
      { name: 'ҶДММ "Сохтмон"', phone: '918001122' },
      { name: 'Бозорбой', phone: '927112233' },
      { name: 'Хуршед', phone: '935445566' },
    ];

    for (const c of customers) {
      await prisma.customer.create({
        data: {
          ...c,
          storeId: store.id,
        }
      });
    }
    console.log('✅ Customers created');

    // 6. Create Industrial Products
    const products = [
      { name: 'Кабели Мисин 3x2.5 (100м)', barcode: '1001', costPrice: 10, minPrice: 12, maxPrice: 15, quantity: 150 },
      { name: 'Насоси Обӣ 1.5kW (Pedrollo)', barcode: '1002', costPrice: 500, minPrice: 550, maxPrice: 600, quantity: 25 },
    ];

    for (const p of products) {
      await prisma.product.upsert({
        where: { storeId_barcode: { storeId: store.id, barcode: p.barcode } },
        update: { quantity: p.quantity, maxPrice: p.maxPrice },
        create: {
          ...p,
          storeId: store.id
        }
      });
    }
    console.log('✅ Products created');

    console.log('✨ Seed completed successfully!');
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    if (error.cause) console.error('Cause:', JSON.stringify(error.cause, null, 2));
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
