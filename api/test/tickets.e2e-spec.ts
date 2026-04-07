import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../src/projects/projects.module';
import { PhasesModule } from '../src/phases/phases.module';
import { TicketsModule } from '../src/tickets/tickets.module';
import { Project } from '../src/projects/project.entity';
import { Phase } from '../src/phases/phase.entity';
import { Ticket } from '../src/tickets/ticket.entity';

describe('Tickets (e2e)', () => {
  let app: INestApplication<App>;
  let phaseId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [Project, Phase, Ticket],
          synchronize: true,
        }),
        ProjectsModule,
        PhasesModule,
        TicketsModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    const proj = await request(app.getHttpServer())
      .post('/projects')
      .send({ title: 'P', rawBrief: 'Some brief text' });
    const phase = await request(app.getHttpServer())
      .post('/phases')
      .send({ projectId: proj.body.id, title: 'Phase 1', order: 1 });
    phaseId = phase.body.id;
  });

  afterAll(async () => { await app.close(); });

  it('POST /tickets creates a ticket with status pending', async () => {
    const res = await request(app.getHttpServer())
      .post('/tickets')
      .send({
        phaseId,
        title: 'Setup repo',
        description: 'Initialize the monorepo',
        acceptanceCriteria: 'docker compose up works',
      })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('pending');
  });

  it('PATCH /tickets/:id/block marks ticket blocked with reason', async () => {
    const ticket = await request(app.getHttpServer())
      .post('/tickets')
      .send({ phaseId, title: 'T2', description: 'desc', acceptanceCriteria: 'ac' });

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${ticket.body.id}/block`)
      .send({ blockedReason: 'What database should we use?' })
      .expect(200);

    expect(res.body.status).toBe('blocked');
    expect(res.body.blockedReason).toBe('What database should we use?');
  });

  it('PATCH /tickets/:id/unblock resumes a blocked ticket', async () => {
    const ticket = await request(app.getHttpServer())
      .post('/tickets')
      .send({ phaseId, title: 'T3', description: 'desc', acceptanceCriteria: 'ac' });

    await request(app.getHttpServer())
      .patch(`/tickets/${ticket.body.id}/block`)
      .send({ blockedReason: 'Question?' });

    const res = await request(app.getHttpServer())
      .patch(`/tickets/${ticket.body.id}/unblock`)
      .send({ answer: 'Use SQLite' })
      .expect(200);

    expect(res.body.status).toBe('in_progress');
  });
});
