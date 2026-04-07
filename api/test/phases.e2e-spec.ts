import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../src/projects/projects.module';
import { PhasesModule } from '../src/phases/phases.module';
import { Project } from '../src/projects/project.entity';
import { Phase } from '../src/phases/phase.entity';

describe('Phases (e2e)', () => {
  let app: INestApplication<App>;
  let projectId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Project, Phase],
          synchronize: true,
        }),
        ProjectsModule,
        PhasesModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    const res = await request(app.getHttpServer())
      .post('/projects')
      .send({ title: 'P1', rawBrief: 'Brief text here' });
    projectId = res.body.id;
  });

  afterAll(async () => { await app.close(); });

  it('POST /phases creates a phase for a project', async () => {
    const res = await request(app.getHttpServer())
      .post('/phases')
      .send({ projectId, title: 'Phase 1: Setup', order: 1 })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('pending');
  });

  it('GET /phases?projectId= returns phases in order', async () => {
    await request(app.getHttpServer())
      .post('/phases')
      .send({ projectId, title: 'Phase 2: Auth', order: 2 });

    const res = await request(app.getHttpServer())
      .get(`/phases?projectId=${projectId}`)
      .expect(200);

    expect(res.body.length).toBeGreaterThanOrEqual(2);
    expect(res.body[0].order).toBeLessThan(res.body[1].order);
  });
});
