import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: 'http://localhost:48005' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.listen(48000);
  console.log('API running on http://localhost:48000');
}
bootstrap().catch(err => {
  console.error(err);
  process.exit(1);
});
