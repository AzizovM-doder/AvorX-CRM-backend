// Seed script for Prisma 7 using Driver Adapter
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
    console.log('✅ Manager created');

    // 4. Create Seller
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
      { name: 'Автомати Барқӣ 32A (ABB)', barcode: '1003', costPrice: 20, minPrice: 25, maxPrice: 35, quantity: 80 },
      { name: 'Лампаи LED 50W (Industrial)', barcode: '1004', costPrice: 5, minPrice: 7, maxPrice: 12, quantity: 300 },
      { name: 'Муҳаррики Барқӣ 5kW', barcode: '1005', costPrice: 1200, minPrice: 1300, maxPrice: 1500, quantity: 10 },
      { name: 'Шланги Баландфишор (10м)', barcode: '1006', costPrice: 40, minPrice: 50, maxPrice: 70, quantity: 45 },
      { name: 'Генератори 3kW', barcode: '1007', costPrice: 2500, minPrice: 2700, maxPrice: 3000, quantity: 5 },
      { name: 'Прожектори 100W', barcode: '1008', costPrice: 15, minPrice: 18, maxPrice: 25, quantity: 120 },
      { name: 'Трансформатори 250kVA', barcode: '1009', costPrice: 15000, minPrice: 16000, maxPrice: 18000, quantity: 2 },
      { name: 'Бетонмешалка 180L', barcode: '1010', costPrice: 1800, minPrice: 2000, maxPrice: 2400, quantity: 8 },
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

    // 7. Create Promo Codes
    const promos = [
      { code: 'AVORX2026', type: 'PERCENT', value: 10, expiresAt: new Date('2026-12-31'), maxUses: 1000 },
      { code: 'OPENING', type: 'PERCENT', value: 5, expiresAt: new Date('2026-06-30'), maxUses: 500 },
    ];

    for (const promo of promos) {
      await prisma.promoCode.upsert({
        where: { code: promo.code },
        update: {},
        create: {
          ...promo,
          storeId: store.id
        },
      });
    }
    console.log('✅ Promo Codes created');

    // 8. Create Subscription Plans and Subscriptions for Managers
    console.log('💳 Creating subscription plans...');
    const manager = await prisma.user.findUnique({ where: { phone: '900000002' } });
    const seller = await prisma.user.findFirst({ where: { role: 'SELLER' } });

    const planDefs = [
      { name: 'FREE', price: 0, description: 'Барои оғози кор', features: ['1 Мағоза', '50 Маҳсулот', 'Ҳисоботи асосӣ'], tier: 'FREE', color: 'slate', isPopular: false },
      { name: 'LITE', price: 99, description: 'Барои тиҷорати хурд', features: ['2 Мағоза', '500 Маҳсулот', 'Дастгирии почта'], tier: 'LITE', color: 'indigo', isPopular: false },
      { name: 'LITE+', price: 149, description: 'Барои рушди тиҷорат', features: ['3 Мағоза', '2000 Маҳсулот', 'Дастгирии почта', 'Рекламаҳо'], tier: 'LITE_PLUS', color: 'emerald', isPopular: false },
      { name: 'PRO', price: 299, description: 'Маҷмӯи пурраи имкониятҳо', features: ['Мағозаҳои номаҳдуд', 'Маҳсулоти номаҳдуд', 'AI Аналитика', 'Ҳисоботҳо'], tier: 'PRO', color: 'amber', isPopular: true },
      { name: 'MAX', price: 999, description: 'Ҳама функсияҳо ва дастгирӣ', features: ['Ҳама функсияҳо', 'Дастгирии 24/7', 'Интегратсияи фармоишӣ', 'AI Аналитика'], tier: 'MAX', color: 'rose', isPopular: false },
    ];

    for (const p of planDefs) {
      await prisma.subscriptionPlan.upsert({
        where: { tier: p.tier },
        update: p,
        create: p,
      });
    }
    console.log('✅ All 5 subscription plans created');

    const proPlan = await prisma.subscriptionPlan.findUnique({ where: { tier: 'PRO' } });

    await prisma.subscription.create({
      data: {
        userId: manager.id,
        planId: proPlan.id,
        tier: 'PRO',
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        isActive: true
      }
    });
    console.log('✅ Subscription created for Manager');

    // 9. Create Transactions for Analytics
    console.log('📊 Seeding Transactions for Analytics...');
    const allProducts = await prisma.product.findMany({ where: { storeId: store.id } });
    
    // Create 50 random transactions across the last 30 days
    for (let i = 0; i < 50; i++) {
      const date = new Date();
      date.setDate(date.getDate() - Math.floor(Math.random() * 30));
      
      const product = allProducts[Math.floor(Math.random() * allProducts.length)];
      const quantity = Math.floor(Math.random() * 5) + 1;
      const totalAmount = Number(product.maxPrice) * quantity;
      
      await prisma.transaction.create({
        data: {
          idempotencyKey: crypto.randomUUID(),
          storeId: store.id,
          sellerId: seller.id,
          type: 'SALE',
          paymentMethod: Math.random() > 0.5 ? 'CASH' : 'CARD',
          totalAmount: totalAmount,
          createdAt: date,
          items: {
            create: [{
              productId: product.id,
              quantity: quantity,
              priceAtSale: product.maxPrice
            }]
          }
        }
      });
    }
    console.log('✅ 50 Transactions created');

    console.log('✨ Seed completed successfully!');
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
