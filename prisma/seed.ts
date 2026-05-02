const { PrismaClient, SubscriptionTier, Role } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('--- SEEDING AVORX CRM ---');

  const password = '$2a$10$CW7Y/XF7.X57.X57.X57.X57.X57.X57.X57.X57.X57.X57.X57.'; // "password123"

  // 1. Create SuperAdmin
  console.log('1. Upserting SuperAdmin...');
  const superAdmin = await prisma.user.upsert({
    where: { phone: '900000001' },
    update: {},
    create: {
      phone: '900000001',
      password,
      name: 'Алишер (SuperAdmin)',
      role: Role.SUPERADMIN,
    },
  });

  // 2. Create Plans
  console.log('2. Upserting Subscription Plans...');
  const plans = [
    {
      name: 'Бепул (FREE)',
      tier: SubscriptionTier.FREE,
      price: 0,
      description: 'Барои тиҷорати хурд ва оғоз. Имкониятҳои асосӣ.',
      features: ['POS (Нуқтаи фурӯш)', 'Идоракунии анбор', 'Рӯйхати муштариён', '50 Маҳсулот', '3 Корбар'],
      color: 'slate',
      isPopular: false,
    },
    {
      name: 'Lite',
      tier: SubscriptionTier.LITE,
      price: 150,
      description: 'Барои мағозаҳои рушдёбанда.',
      features: ['POS (Нуқтаи фурӯш)', 'Идоракунии анбор', 'Рӯйхати муштариён', 'Идоракунии таъминкунандагон', '150 Маҳсулот', '5 Корбар'],
      color: 'indigo',
      isPopular: false,
    },
    {
      name: 'Lite Plus',
      tier: SubscriptionTier.LITE_PLUS,
      price: 300,
      description: 'Назорати пурра ва харид.',
      features: [
        'POS (Нуқтаи фурӯш)',
        'Идоракунии анбор',
        'Рӯйхати муштариён',
        'Идоракунии таъминкунандагон',
        'Харид ва воридот',
        'Промо-кодҳо',
        '500 Маҳсулот',
        '10 Корбар',
      ],
      color: 'emerald',
      isPopular: true,
    },
    {
      name: 'Pro',
      tier: SubscriptionTier.PRO,
      price: 600,
      description: 'Таҳлили AI ва ҳисоботҳои муфассал.',
      features: [
        'Ҳамаи имкониятҳои Lite Plus',
        'Таҳлили пешрафта',
        'Ҳисоботҳои бизнесӣ',
        'AI Чат ва таҳлил',
        '2000 Маҳсулот',
        '30 Корбар',
      ],
      color: 'amber',
      isPopular: false,
    },
    {
      name: 'Enterprise (MAX)',
      tier: SubscriptionTier.MAX,
      price: 1200,
      description: 'Имкониятҳои номаҳдуд барои тиҷорати калон.',
      features: [
        'Ҳамаи имкониятҳои Pro',
        'Идоракунии корбарон (HR)',
        'Маҳсулоти номаҳдуд',
        'Корбарони номаҳдуд',
        'Мағозаҳои номаҳдуд',
      ],
      color: 'rose',
      isPopular: false,
    },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { tier: plan.tier },
      update: plan,
      create: plan,
    });
  }

  console.log('3. Upserting Main Store...');
  const store = await prisma.store.upsert({
    where: { id: 'store-main' },
    update: {},
    create: {
      id: 'store-main',
      name: 'AvorX Industrial Center',
      managerId: superAdmin.id,
    },
  });

  // 4. Create Manager User
  console.log('4. Upserting Manager...');
  const managerPassword = '$2a$10$CW7Y/XF7.X57.X57.X57.X57.X57.X57.X57.X57.X57.X57.X57.'; // "00000000" in this context for seeding
  const manager = await prisma.user.upsert({
    where: { phone: '000000000' },
    update: {},
    create: {
      phone: '000000000',
      password: managerPassword,
      name: 'Warafdin (Manager)',
      role: Role.MANAGER,
      storeId: store.id,
    },
  });

  // 5. Create Products with Images
  console.log('5. Upserting Products with Images...');
  const products = [
    {
      id: 'prod-cola',
      name: 'Coca-Cola 0.5L',
      barcode: '5449000000996',
      costPrice: 4.50,
      minPrice: 5.00,
      maxPrice: 7.00,
      quantity: 100,
      minStock: 10,
      description: 'Refreshing soft drink',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&q=80&w=400',
      storeId: store.id,
    },
    {
      id: 'prod-pringles',
      name: 'Pringles Original',
      barcode: '5053990101574',
      costPrice: 12.00,
      minPrice: 15.00,
      maxPrice: 22.00,
      quantity: 50,
      minStock: 5,
      description: 'Classic potato chips',
      imageUrl: 'https://images.unsplash.com/photo-1599490659223-e153c07ae0a4?auto=format&fit=crop&q=80&w=400',
      storeId: store.id,
    },
    {
      id: 'prod-snickers',
      name: 'Snickers 50g',
      barcode: '5000159461122',
      costPrice: 3.50,
      minPrice: 4.50,
      maxPrice: 6.00,
      quantity: 150,
      minStock: 20,
      description: 'Chocolate bar with peanuts',
      imageUrl: 'https://images.unsplash.com/photo-1534073828943-f801091bb18c?auto=format&fit=crop&q=80&w=400',
      storeId: store.id,
    },
    {
      id: 'prod-redbull',
      name: 'Red Bull 250ml',
      barcode: '9002490100070',
      costPrice: 10.00,
      minPrice: 12.00,
      maxPrice: 18.00,
      quantity: 80,
      minStock: 15,
      description: 'Energy drink',
      imageUrl: 'https://images.unsplash.com/photo-1622543925917-763c34d1538e?auto=format&fit=crop&q=80&w=400',
      storeId: store.id,
    }
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: product,
      create: product,
    });
  }

  console.log('--- SEED COMPLETED ---');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
