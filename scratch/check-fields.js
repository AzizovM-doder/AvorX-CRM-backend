const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Product fields in Prisma Client:');
  // We can't easily see fields from the client object directly, 
  // but we can check the DMMF if we really want, 
  // or just try a dummy operation.
  
  try {
    const dmmf = prisma._baseClient._dmmf;
    const productModel = dmmf.datamodel.models.find(m => m.name === 'Product');
    console.log('Fields:', productModel.fields.map(f => f.name));
  } catch (e) {
    console.log('Could not get DMMF');
  } finally {
    await prisma.$disconnect();
  }
}

main();
