import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const stores = await prisma.store.findMany();
  if (stores.length === 0) {
    console.log('No stores found');
    return;
  }

  const storeId = stores[0].id;
  console.log('Using storeId:', storeId);

  const products = [
    {
      name: 'Coca-Cola 0.5L',
      barcode: '5449000000996',
      costPrice: 4.50,
      minPrice: 5.00,
      maxPrice: 7.00,
      quantity: 50,
      minStock: 10,
      description: 'Refreshing soft drink',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&q=80&w=400',
      storeId,
    },
    {
      name: 'Pringles Original',
      barcode: '5053990101574',
      costPrice: 12.00,
      minPrice: 15.00,
      maxPrice: 22.00,
      quantity: 30,
      minStock: 5,
      description: 'Classic potato chips',
      imageUrl: 'https://images.unsplash.com/photo-1599490659223-e153c07ae0a4?auto=format&fit=crop&q=80&w=400',
      storeId,
    },
    {
      name: 'Snickers 50g',
      barcode: '5000159461122',
      costPrice: 3.50,
      minPrice: 4.50,
      maxPrice: 6.00,
      quantity: 100,
      minStock: 20,
      description: 'Chocolate bar with peanuts',
      imageUrl: 'https://images.unsplash.com/photo-1534073828943-f801091bb18c?auto=format&fit=crop&q=80&w=400',
      storeId,
    },
    {
      name: 'Red Bull 250ml',
      barcode: '9002490100070',
      costPrice: 10.00,
      minPrice: 12.00,
      maxPrice: 18.00,
      quantity: 45,
      minStock: 15,
      description: 'Energy drink',
      imageUrl: 'https://images.unsplash.com/photo-1622543925917-763c34d1538e?auto=format&fit=crop&q=80&w=400',
      storeId,
    }
  ];

  for (const product of products) {
    await prisma.product.create({
      data: {
        ...product,
        costPrice: Number(product.costPrice),
        minPrice: Number(product.minPrice),
        maxPrice: Number(product.maxPrice),
      }
    });
    console.log('Created product:', product.name);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
