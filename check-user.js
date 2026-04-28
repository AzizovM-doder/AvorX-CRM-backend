const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function checkUser() {
  const user = await prisma.user.findUnique({
    where: { phone: '902374422' }
  });
  
  if (user) {
    const isMatch = await bcrypt.compare('password123', user.password);
    console.log('User found:', user.phone);
    console.log('Role:', user.role);
    console.log('Password match (password123):', isMatch);
  } else {
    console.log('User not found');
  }
  
  await prisma.$disconnect();
  await pool.end();
  process.exit(0);
}

checkUser();
