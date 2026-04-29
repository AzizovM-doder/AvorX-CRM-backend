const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const seller = await prisma.user.findUnique({
    where: { phone: '900000003' },
    include: { assignedStore: true }
  });
  console.log('Seller:', { id: seller.id, role: seller.role, storeId: seller.storeId });
  
  if (seller.storeId) {
    const store = await prisma.store.findUnique({
      where: { id: seller.storeId },
    });
    console.log('Store:', store);
    
    const manager = await prisma.user.findUnique({
      where: { id: store.managerId },
      include: { subscriptions: true }
    });
    console.log('Manager:', { id: manager.id, role: manager.role, subs: manager.subscriptions });
  }
}

main().finally(() => pool.end());
