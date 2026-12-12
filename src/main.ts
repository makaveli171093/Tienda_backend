import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import * as path from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const configService = app.get(ConfigService);

  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const port = configService.get<number>('PORT', 3000);
  const apiPrefix = configService.get<string>('API_PREFIX', 'api/v1');
  const appName = configService.get<string>('APP_NAME', 'Tienda Marketplace API');
  const storageDriver = configService.get<string>('STORAGE_DRIVER', 'local');

  // Cabeceras de seguridad HTTP
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Cookies HttpOnly
  app.use(cookieParser());

  // CORS estricto por lista blanca
  const allowedOrigins = configService
    .get<string>('CORS_ORIGINS', 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origen bloqueado por CORS: ${origin}`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Idempotency-Key'],
  });

  // Validación estricta anti Mass-Assignment
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Servir archivos subidos localmente solo cuando STORAGE_DRIVER=local
  if (storageDriver === 'local') {
    const uploadDir = configService.get<string>('LOCAL_UPLOAD_DIR', 'uploads');
    app.useStaticAssets(path.resolve(process.cwd(), uploadDir), {
      prefix: '/uploads/',
    });
  }

  app.setGlobalPrefix(apiPrefix);
  app.enableShutdownHooks();

  // Swagger habilitado solo fuera de producción
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle(appName)
      .setDescription('API Multi-Tienda (Admin, Vendedores y Compradores)')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
    logger.log(`Swagger disponible en http://localhost:${port}/api/docs`);
  }

  await app.listen(port);
  logger.log(`API corriendo en http://localhost:${port}/${apiPrefix} [${nodeEnv}]`);
}

void bootstrap();
