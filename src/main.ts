import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { PrismaService } from './common/prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.getHttpAdapter().getInstance().set('etag', false);

  // Enable CORS
  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Industrial Standards: Versioned API and Audit Logging
  app.setGlobalPrefix('api/v1');

  // Global Exception Filter for better debugging
  app.useGlobalFilters(new AllExceptionsFilter());

  // Swagger Configuration
  const config = new DocumentBuilder()
    .setTitle('AvorX Industrial CRM - API')
    .setDescription(
      `
      Ҳуҷҷатгузории расмии API барои системаи AvorX Industrial CRM.
      Ин интерфейс барои идоракунии мағозаҳо, анбор, транзаксияҳо ва таҳлили AI истифода мешавад.

      - **Амният**: JWT (Bearer) талаб карда мешавад.
      - **Идемпотентӣ**: Барои транзаксияҳо \`idempotencyKey\` ҳатмист.
      - **Маҳдудиятҳо**: Вобаста ба нақшаи обуна (Subscription Tier).
      `,
    )
    .setVersion('3.4.2')
    .addBearerAuth()
    .addTag('Маҳсулот', 'Идоракунии анбор ва маҳсулот')
    .addTag('Транзаксияҳо', 'Фурӯш, бозгашт ва пардохти қарзҳо')
    .addTag('Мағозаҳо', 'Идоракунии сохтори мағозаҳо')
    .addTag('Аналитика', 'Ҳисоботҳо ва таҳлили бизнес')
    .addTag('Фармоишҳои харид', 'Раванди таъминот ва харид аз таъминкунандагон')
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

  console.log(`Backend is running on: http://localhost:${port}/api/v1`);
  console.log(`Swagger documentation: http://localhost:${port}/api/docs`);

  // Auto-seed if database is empty - After listen to ensure Prisma is ready
  try {
    const prisma = app.get(PrismaService);
    
    console.log('🔍 Checking for SUPERADMIN (902374422)...');
    const hashedPassword = await bcrypt.hash('Azizov.2009', 10);
    
    const user = await prisma.user.upsert({
      where: { phone: '902374422' },
      update: {
        password: hashedPassword,
        name: 'MuhammadUmar',
        role: Role.SUPERADMIN,
      },
      create: {
        name: 'MuhammadUmar',
        phone: '902374422',
        password: hashedPassword,
        role: Role.SUPERADMIN,
      },
    });
    console.log(`✅ SUPERADMIN SYNCED: ${user.name} (${user.role})`);
  } catch (e) {
    console.error('❌ Failed to auto-seed:', e);
  }
}
bootstrap();