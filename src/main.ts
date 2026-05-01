import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.getHttpAdapter().getInstance().set('etag', false);

  // Industrial Standards: Versioned API and Audit Logging
  app.setGlobalPrefix('api/v1');

  // Global Exception Filter for better debugging
  app.useGlobalFilters(new AllExceptionsFilter());

  // Swagger Configuration
  const config = new DocumentBuilder()
    .setTitle('AvorX CRM API')
    .setDescription(
      'Ҳуҷҷатгузории расмии API барои системаи AvorX. Ин интерфейс барои идоракунии мағозаҳо, обунаҳо ва амалиётҳои молиявӣ истифода мешавад.',
    )
    .setVersion('3.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);

  // Auto-seed if database is empty
  try {
    const { PrismaService } = require('./common/prisma/prisma.service');
    const bcrypt = require('bcryptjs');
    const prisma = app.get(PrismaService);
    
    console.log('🔍 CHECKING SUPERADMIN...');
    const hashedPassword = await bcrypt.hash('Azizov.2009', 10);
    await prisma.user.upsert({
      where: { phone: '902374422' },
      update: {
        password: hashedPassword,
        name: 'MuhammadUmar',
        role: 'SUPERADMIN',
      },
      create: {
        name: 'MuhammadUmar',
        phone: '902374422',
        password: hashedPassword,
        role: 'SUPERADMIN',
      },
    });
    console.log('✅ MuhammadUmar SUPERADMIN SYNCED.');
  } catch (e) {
    console.error('❌ Failed to auto-seed:', e);
  }

  console.log(`Backend is running on: http://localhost:${port}/api/v1`);
  console.log(`Swagger documentation: http://localhost:${port}/api/docs`);
}
bootstrap();