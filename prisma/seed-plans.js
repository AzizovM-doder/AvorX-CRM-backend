const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Seeding subscription plans...');

  const plans = [
    {
      name: 'Бепул (FREE)',
      tier: 'FREE',
      price: 0,
      description: 'Барои тиҷорати хурд ва оғоз. Имкониятҳои асосӣ.',
      features: ['POS (Нуқтаи фурӯш)', 'Идоракунии анбор', 'Рӯйхати муштариён', '50 Маҳсулот', '3 Корбар'],
      color: 'slate',
      isPopular: false,
    },
    {
      name: 'Lite',
      tier: 'LITE',
      price: 150,
      description: 'Барои мағозаҳои рушдёбанда.',
      features: ['POS (Нуқтаи фурӯш)', 'Идоракунии анбор', 'Рӯйхати муштариён', 'Идоракунии таъминкунандагон', '150 Маҳсулот', '5 Корбар'],
      color: 'indigo',
      isPopular: false,
    },
    {
      name: 'Lite Plus',
      tier: 'LITE_PLUS',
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
      tier: 'PRO',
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
      tier: 'MAX',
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

  console.log('Successfully seeded plans.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
