const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  try {
    const user = await prisma.user.findFirst();
    console.log('User found:', user);
  } catch (e) {
    console.error('Error Name:', e.name);
    console.error('Error Message:', e.message);
    if (e.cause) {
        console.error('Cause Stringified:', JSON.stringify(e.cause, null, 2));
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main();
