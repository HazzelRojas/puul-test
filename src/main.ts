import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  app.enableCors();

  const config = new DocumentBuilder()
    .setTitle('Puul Task Manager API')
    .setDescription('API de gestión de tareas y usuarios para equipos.')
    .setVersion('1.0')
    .addTag('users', 'Endpoint para gestión de usuarios')
    .addTag('tasks', 'Endpoint para gestión de tareas y analítica')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Aplicación corriendo en: http://localhost:${port}`);
  console.log(`Swagger Docs disponibles en: http://localhost:${port}/api/docs`);
}
bootstrap();
