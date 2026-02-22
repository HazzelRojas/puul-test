import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';

describe('App e2e', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );

    await app.init();

    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Users', () => {
    beforeEach(async () => {
      await dataSource.query('TRUNCATE TABLE users CASCADE;');
    });

    it('should create a new user', async () => {
      const payload = {
        name: 'Roberto Gómez',
        email: 'roberto@puul.mx',
        role: 'member',
      };

      const res = await request(app.getHttpServer())
        .post('/users')
        .send(payload)
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe(payload.name);
    });

    it('should reject creation with invalid email', () => {
      return request(app.getHttpServer())
        .post('/users')
        .send({
          name: 'Hacker',
          email: 'correo-falso',
          role: 'admin',
        })
        .expect(400);
    });

    it('should return 409 Conflict when creating a user with an existing email', async () => {
      const payload = {
        name: 'Ana Martínez',
        email: 'ana@puul.mx',
        role: 'member',
      };

      await request(app.getHttpServer())
        .post('/users')
        .send(payload)
        .expect(201);

      return request(app.getHttpServer())
        .post('/users')
        .send(payload)
        .expect(409);
    });

    it('should return a list of users with pagination metadata', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .send({ name: 'Luis Pérez', email: 'luis@puul.mx', role: 'admin' });
      await request(app.getHttpServer())
        .post('/users')
        .send({ name: 'María López', email: 'maria@puul.mx', role: 'member' });

      const res = await request(app.getHttpServer())
        .get('/users?limit=1&offset=0')
        .expect(200);

      expect(res.body.items).toHaveLength(1);
      expect(res.body.total).toBe(2);
      expect(res.body.limit).toBe(1);
      expect(res.body.offset).toBe(0);
    });
  });

  describe('Tasks', () => {
    let testUserId: string;

    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const futureDate = nextMonth.toISOString().split('T')[0];

    beforeEach(async () => {
      await dataSource.query('TRUNCATE TABLE users CASCADE;');
      await dataSource.query('TRUNCATE TABLE tasks CASCADE;');

      const userRes = await request(app.getHttpServer())
        .post('/users')
        .send({ name: 'Hazzel Tech Lead', email: 'hazzel@puul.mx', role: 'admin' });

      testUserId = userRes.body.id;
    });

    it('should create a task assigned to an existing user', async () => {
      const payload = {
        title: 'Desplegar en Railway',
        description: 'Configurar Dockerfile y variables de entorno productivas',
        estimated_hours: 3,
        monetary_cost: 0.0,
        due_date: futureDate,
        status: 'active',
        user_ids: [testUserId],
      };

      const res = await request(app.getHttpServer())
        .post('/tasks')
        .send(payload)
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.title).toBe(payload.title);
    });

    it('should filter tasks by title using fuzzy search', async () => {
      await request(app.getHttpServer())
        .post('/tasks')
        .send({
          title: 'Optimizar query de analytics',
          description: 'Cambiar SQL crudo por QueryBuilder para mejorar testing',
          estimated_hours: 5,
          monetary_cost: 350,
          due_date: futureDate,
          status: 'active',
          user_ids: [testUserId],
        });

      const res = await request(app.getHttpServer())
        .get('/tasks?title=analytics')
        .expect(200);

      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].title).toBe('Optimizar query de analytics');
    });

    it('should return 400 when filtering with invalid sort parameter', () => {
      return request(app.getHttpServer())
        .get('/tasks?sort=invalid_sort_param')
        .expect(400);
    });

    it('should retrieve productivity and financial analytics', async () => {
      await request(app.getHttpServer())
        .post('/tasks')
        .send({
          title: 'Refactor Auth',
          description: 'Implementar JWT dinámico',
          estimated_hours: 8,
          monetary_cost: 500,
          due_date: futureDate,
          status: 'completed',
          user_ids: [testUserId],
        });

      const res = await request(app.getHttpServer())
        .get('/tasks/analytics')
        .expect(200);

      expect(res.body).toHaveProperty('productivity_by_user');
      expect(res.body).toHaveProperty('financial_summary');
      expect(Number(res.body.financial_summary.total_completed_cost)).toBe(500);
    });
  });
});
