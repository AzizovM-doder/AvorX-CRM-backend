require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const result = await prisma.user.updateMany({
    data: { role: 'SUPERADMIN' }
  });
  console.log(`Updated ${result.count} users to SUPERADMIN`);
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
