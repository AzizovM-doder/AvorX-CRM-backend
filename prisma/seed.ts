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

  // 3. Create Default Store for SuperAdmin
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
