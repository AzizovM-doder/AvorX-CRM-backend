const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function resetPassword() {
  const hashedPassword = await bcrypt.hash('password123', 10);
  
  const user = await prisma.user.update({
    where: { phone: '902374422' },
    data: { password: hashedPassword }
  });
  
  console.log('Password reset successfully for:', user.phone);
  
  await prisma.$disconnect();
  await pool.end();
  process.exit(0);
}

resetPassword();
