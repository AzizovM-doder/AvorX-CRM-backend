const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function checkSub() {
  const user = await prisma.user.findUnique({
    where: { phone: '900000002' },
    include: { subscriptions: true }
  });
  console.log(JSON.stringify(user, null, 2));
  await prisma.$disconnect();
  await pool.end();
  process.exit(0);
}

checkSub();
