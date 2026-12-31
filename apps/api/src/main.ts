import { IncomingMessage, ServerResponse } from 'node:http';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { APP_NAME } from '@baba-tjba/shared';
import { AppModule } from './app.module';

let nestAppPromise: Promise<INestApplication> | undefined;

async function createNestApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const corsOrigin =
    config.get<string>('CORS_ORIGIN') ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3000');

  app.enableCors({
    origin: corsOrigin.includes(',')
      ? corsOrigin.split(',').map((origin) => origin.trim())
      : corsOrigin,
    credentials: true,
  });

  // Prefixo público usado no rewrite da Vercel: /api/* → serviço api.
  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle(`${APP_NAME} API`)
    .setDescription('API de gerenciamento do Baba Amigos do TJBA')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  if (process.env.VERCEL) {
    await app.init();
  }

  return app;
}

function getNestApp(): Promise<INestApplication> {
  nestAppPromise ??= createNestApp();
  return nestAppPromise;
}

async function bootstrapLocal(): Promise<void> {
  const app = await getNestApp();
  const config = app.get(ConfigService);
  const port = Number(config.get('API_PORT') ?? process.env.PORT ?? 3001);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`${APP_NAME} API listening on http://localhost:${port}`);
  // eslint-disable-next-line no-console
  console.log(`Swagger: http://localhost:${port}/api/docs`);
}

// A Vercel carrega este arquivo como função e exige um export.
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const app = await getNestApp();
  const expressApp = app.getHttpAdapter().getInstance() as (
    request: IncomingMessage,
    response: ServerResponse,
  ) => void;
  expressApp(req, res);
}

if (!process.env.VERCEL) {
  void bootstrapLocal();
}
