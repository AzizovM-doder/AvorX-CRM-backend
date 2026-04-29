const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const transactions = await prisma.transaction.findMany({
    take: 10,
    orderBy: { createdAt: 'desc' },
  });
  console.log(transactions.map(t => ({ id: t.id, type: t.type, createdAt: t.createdAt })));
}

main().finally(() => pool.end());
