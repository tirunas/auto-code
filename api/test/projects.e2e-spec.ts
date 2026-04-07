import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../src/projects/projects.module';
import { Project } from '../src/projects/project.entity';

describe('Projects (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Project],
          synchronize: true,
        }),
        ProjectsModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /projects creates a project', async () => {
    const res = await request(app.getHttpServer())
      .post('/projects')
      .send({ title: 'Test Project', rawBrief: 'Build something cool' })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.title).toBe('Test Project');
    expect(res.body.status).toBe('draft');
  });

  it('GET /projects returns list', async () => {
    const res = await request(app.getHttpServer())
      .get('/projects')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
  });

  it('GET /projects/:id returns one project', async () => {
    const created = await request(app.getHttpServer())
      .post('/projects')
      .send({ title: 'Another', rawBrief: 'Brief text here' });

    const res = await request(app.getHttpServer())
      .get(`/projects/${created.body.id}`)
      .expect(200);

    expect(res.body.title).toBe('Another');
  });
});
