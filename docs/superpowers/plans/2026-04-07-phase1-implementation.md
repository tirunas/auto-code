# auto-code Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local tool where a developer pastes a rough project brief, a Refinement Agent interviews them, and a Planner Agent produces a structured phase/ticket plan displayed on a visual React dashboard.

**Architecture:** Python FastAPI orchestrator (stateless AI brain) ↔ NestJS API (SQLite, WebSocket gateway, REST) ↔ React dashboard (Vite, TailwindCSS, shadcn/ui). NestJS is the single source of truth. All three services run via `docker compose up`.

**Tech Stack:** Python 3.11 + FastAPI + Anthropic SDK | NestJS 10 + TypeORM + SQLite + socket.io | React 18 + Vite + TypeScript + TailwindCSS + shadcn/ui + TanStack Query + socket.io-client

---

## File Map

```
auto-code/
├── docker-compose.yml
├── orchestrator/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py                         # FastAPI app entry
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── base.py                     # BaseAgent abstract class
│   │   ├── refinement.py               # RefinementAgent
│   │   └── planner.py                  # PlannerAgent
│   ├── models/
│   │   ├── __init__.py
│   │   └── schemas.py                  # Pydantic request/response models
│   ├── routers/
│   │   ├── __init__.py
│   │   └── jobs.py                     # POST /jobs/refine, POST /jobs/plan
│   └── tests/
│       ├── conftest.py
│       ├── test_refinement_agent.py
│       └── test_planner_agent.py
├── api/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── projects/
│   │   │   ├── project.entity.ts
│   │   │   ├── projects.module.ts
│   │   │   ├── projects.service.ts
│   │   │   ├── projects.controller.ts
│   │   │   └── dto/
│   │   │       ├── create-project.dto.ts
│   │   │       └── update-project.dto.ts
│   │   ├── phases/
│   │   │   ├── phase.entity.ts
│   │   │   ├── phases.module.ts
│   │   │   ├── phases.service.ts
│   │   │   └── phases.controller.ts
│   │   ├── tickets/
│   │   │   ├── ticket.entity.ts
│   │   │   ├── tickets.module.ts
│   │   │   ├── tickets.service.ts
│   │   │   └── tickets.controller.ts
│   │   ├── notifications/
│   │   │   ├── notification.entity.ts
│   │   │   ├── notifications.module.ts
│   │   │   └── notifications.service.ts
│   │   └── orchestrator/
│   │       ├── orchestrator.gateway.ts  # WebSocket proxy to Python
│   │       └── orchestrator.module.ts
│   └── test/
│       ├── projects.e2e-spec.ts
│       ├── phases.e2e-spec.ts
│       └── tickets.e2e-spec.ts
└── web/
    ├── Dockerfile
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx                      # Router setup
    │   ├── lib/
    │   │   ├── api.ts                   # axios instance + typed API calls
    │   │   └── socket.ts                # socket.io-client singleton
    │   ├── hooks/
    │   │   ├── useProjects.ts           # TanStack Query hooks for projects
    │   │   ├── useBoard.ts              # phases + tickets for a project
    │   │   └── useNotifications.ts      # unread count + list
    │   ├── components/
    │   │   ├── Layout.tsx               # navbar + notification bell
    │   │   ├── NotificationBell.tsx
    │   │   ├── RefinementChat.tsx       # live WebSocket chat UI
    │   │   ├── TicketCard.tsx
    │   │   ├── PhaseColumn.tsx
    │   │   └── RoadmapTimeline.tsx
    │   └── pages/
    │       ├── Home.tsx
    │       ├── NewProject.tsx
    │       ├── ProjectBoard.tsx
    │       ├── Roadmap.tsx
    │       └── Notifications.tsx
    └── src/__tests__/
        ├── RefinementChat.test.tsx
        ├── TicketCard.test.tsx
        └── Home.test.tsx
```

---

## Task 1: Monorepo Scaffold + Docker Compose

**Files:**
- Create: `docker-compose.yml`
- Create: `orchestrator/Dockerfile`
- Create: `orchestrator/requirements.txt`
- Create: `api/Dockerfile`
- Create: `web/Dockerfile`
- Create: `.env.example`

- [ ] **Step 1: Create `.env.example`**

```bash
# .env.example
ANTHROPIC_API_KEY=your_key_here
ORCHESTRATOR_URL=http://orchestrator:8001
NODE_ENV=development
```

- [ ] **Step 2: Create `docker-compose.yml`**

```yaml
version: '3.9'

services:
  orchestrator:
    build: ./orchestrator
    ports:
      - "8001:8001"
    environment:
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
    volumes:
      - ./orchestrator:/app
    command: uvicorn main:app --host 0.0.0.0 --port 8001 --reload

  api:
    build: ./api
    ports:
      - "3000:3000"
    environment:
      - ORCHESTRATOR_URL=http://orchestrator:8001
      - NODE_ENV=development
    volumes:
      - ./api:/app
      - /app/node_modules
    depends_on:
      - orchestrator
    command: npm run start:dev

  web:
    build: ./web
    ports:
      - "5173:5173"
    volumes:
      - ./web:/app
      - /app/node_modules
    depends_on:
      - api
    command: npm run dev -- --host
```

- [ ] **Step 3: Create `orchestrator/Dockerfile`**

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
```

- [ ] **Step 4: Create `orchestrator/requirements.txt`**

```
fastapi==0.111.0
uvicorn[standard]==0.29.0
anthropic==0.25.0
pydantic==2.7.0
pytest==8.2.0
pytest-asyncio==0.23.6
httpx==0.27.0
websockets==12.0
```

- [ ] **Step 5: Create `api/Dockerfile`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
```

- [ ] **Step 6: Create `web/Dockerfile`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
```

- [ ] **Step 7: Copy `.env.example` to `.env` and add your Anthropic key**

```bash
cp .env.example .env
# Edit .env and set ANTHROPIC_API_KEY=sk-ant-...
```

- [ ] **Step 8: Commit**

```bash
git add docker-compose.yml .env.example orchestrator/Dockerfile orchestrator/requirements.txt api/Dockerfile web/Dockerfile
git commit -m "chore: add monorepo scaffold and docker compose"
```

---

## Task 2: NestJS API Bootstrap

**Files:**
- Create: `api/package.json`
- Create: `api/tsconfig.json`
- Create: `api/src/main.ts`
- Create: `api/src/app.module.ts`

- [ ] **Step 1: Scaffold NestJS app**

```bash
cd api
npx @nestjs/cli new . --package-manager npm --skip-git --language typescript
# When asked about directory — choose current directory
```

- [ ] **Step 2: Install additional dependencies**

```bash
cd api
npm install @nestjs/typeorm typeorm better-sqlite3 @nestjs/websockets @nestjs/platform-socket.io socket.io class-validator class-transformer
npm install --save-dev @types/better-sqlite3
```

- [ ] **Step 3: Replace `src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
  ],
})
export class AppModule {}
```

- [ ] **Step 4: Replace `src/main.ts`**

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: 'http://localhost:5173' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.listen(3000);
  console.log('API running on http://localhost:3000');
}
bootstrap();
```

- [ ] **Step 5: Verify it starts**

```bash
cd api && npm run start:dev
```

Expected: `API running on http://localhost:3000` with no errors.

- [ ] **Step 6: Commit**

```bash
cd api
git add .
git commit -m "feat(api): bootstrap NestJS app with TypeORM SQLite"
```

---

## Task 3: NestJS — Projects Module

**Files:**
- Create: `api/src/projects/project.entity.ts`
- Create: `api/src/projects/dto/create-project.dto.ts`
- Create: `api/src/projects/dto/update-project.dto.ts`
- Create: `api/src/projects/projects.service.ts`
- Create: `api/src/projects/projects.controller.ts`
- Create: `api/src/projects/projects.module.ts`
- Create: `api/test/projects.e2e-spec.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Write the failing e2e test**

Create `api/test/projects.e2e-spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../src/projects/projects.module';
import { Project } from '../src/projects/project.entity';

describe('Projects (e2e)', () => {
  let app: INestApplication;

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
      .send({ title: 'Another', rawBrief: 'Brief' });

    const res = await request(app.getHttpServer())
      .get(`/projects/${created.body.id}`)
      .expect(200);

    expect(res.body.title).toBe('Another');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd api && npm run test:e2e -- --testPathPattern=projects
```

Expected: FAIL — `Cannot find module '../src/projects/projects.module'`

- [ ] **Step 3: Create `api/src/projects/project.entity.ts`**

```typescript
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export type ProjectStatus = 'draft' | 'refining' | 'planning' | 'active' | 'done';

@Entity()
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column('text')
  rawBrief: string;

  @Column('text', { nullable: true })
  refinedSpec: string | null;

  @Column({ default: 'draft' })
  status: ProjectStatus;

  @CreateDateColumn()
  createdAt: Date;
}
```

- [ ] **Step 4: Create `api/src/projects/dto/create-project.dto.ts`**

```typescript
import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @MinLength(10)
  rawBrief: string;
}
```

- [ ] **Step 5: Create `api/src/projects/dto/update-project.dto.ts`**

```typescript
import { IsString, IsOptional, IsIn } from 'class-validator';
import { ProjectStatus } from '../project.entity';

export class UpdateProjectDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  rawBrief?: string;

  @IsString()
  @IsOptional()
  refinedSpec?: string;

  @IsIn(['draft', 'refining', 'planning', 'active', 'done'])
  @IsOptional()
  status?: ProjectStatus;
}
```

- [ ] **Step 6: Create `api/src/projects/projects.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from './project.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly repo: Repository<Project>,
  ) {}

  create(dto: CreateProjectDto): Promise<Project> {
    const project = this.repo.create(dto);
    return this.repo.save(project);
  }

  findAll(): Promise<Project[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.repo.findOne({ where: { id } });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }

  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.findOne(id);
    Object.assign(project, dto);
    return this.repo.save(project);
  }
}
```

- [ ] **Step 7: Create `api/src/projects/projects.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(@Body() dto: CreateProjectDto) {
    return this.projectsService.create(dto);
  }

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }
}
```

- [ ] **Step 8: Create `api/src/projects/projects.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Project } from './project.entity';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Project])],
  providers: [ProjectsService],
  controllers: [ProjectsController],
  exports: [ProjectsService],
})
export class ProjectsModule {}
```

- [ ] **Step 9: Register in `api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from './projects/projects.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
    ProjectsModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 10: Run tests to verify they pass**

```bash
cd api && npm run test:e2e -- --testPathPattern=projects
```

Expected: PASS — 3 tests passing.

- [ ] **Step 11: Commit**

```bash
cd api
git add src/projects/ test/projects.e2e-spec.ts src/app.module.ts
git commit -m "feat(api): add Projects module with CRUD"
```

---

## Task 4: NestJS — Phases Module

**Files:**
- Create: `api/src/phases/phase.entity.ts`
- Create: `api/src/phases/phases.service.ts`
- Create: `api/src/phases/phases.controller.ts`
- Create: `api/src/phases/phases.module.ts`
- Create: `api/test/phases.e2e-spec.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Write failing e2e test**

Create `api/test/phases.e2e-spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../src/projects/projects.module';
import { PhasesModule } from '../src/phases/phases.module';
import { Project } from '../src/projects/project.entity';
import { Phase } from '../src/phases/phase.entity';

describe('Phases (e2e)', () => {
  let app: INestApplication;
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd api && npm run test:e2e -- --testPathPattern=phases
```

Expected: FAIL — `Cannot find module '../src/phases/phases.module'`

- [ ] **Step 3: Create `api/src/phases/phase.entity.ts`**

```typescript
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Project } from '../projects/project.entity';

export type PhaseStatus = 'pending' | 'in_progress' | 'done';

@Entity()
export class Phase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  projectId: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @Column()
  title: string;

  @Column({ type: 'int' })
  order: number;

  @Column({ default: 'pending' })
  status: PhaseStatus;
}
```

- [ ] **Step 4: Create `api/src/phases/phases.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Phase } from './phase.entity';

@Injectable()
export class PhasesService {
  constructor(
    @InjectRepository(Phase)
    private readonly repo: Repository<Phase>,
  ) {}

  create(dto: { projectId: string; title: string; order: number }): Promise<Phase> {
    const phase = this.repo.create(dto);
    return this.repo.save(phase);
  }

  findByProject(projectId: string): Promise<Phase[]> {
    return this.repo.find({ where: { projectId }, order: { order: 'ASC' } });
  }

  async findOne(id: string): Promise<Phase> {
    const phase = await this.repo.findOne({ where: { id } });
    if (!phase) throw new NotFoundException(`Phase ${id} not found`);
    return phase;
  }

  async update(id: string, dto: Partial<Phase>): Promise<Phase> {
    const phase = await this.findOne(id);
    Object.assign(phase, dto);
    return this.repo.save(phase);
  }

  createMany(phases: { projectId: string; title: string; order: number }[]): Promise<Phase[]> {
    const entities = this.repo.create(phases);
    return this.repo.save(entities);
  }
}
```

- [ ] **Step 5: Create `api/src/phases/phases.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { PhasesService } from './phases.service';

@Controller('phases')
export class PhasesController {
  constructor(private readonly phasesService: PhasesService) {}

  @Post()
  create(@Body() dto: { projectId: string; title: string; order: number }) {
    return this.phasesService.create(dto);
  }

  @Get()
  findByProject(@Query('projectId') projectId: string) {
    return this.phasesService.findByProject(projectId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: Partial<{ title: string; status: string; order: number }>) {
    return this.phasesService.update(id, dto);
  }
}
```

- [ ] **Step 6: Create `api/src/phases/phases.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Phase } from './phase.entity';
import { PhasesService } from './phases.service';
import { PhasesController } from './phases.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Phase])],
  providers: [PhasesService],
  controllers: [PhasesController],
  exports: [PhasesService],
})
export class PhasesModule {}
```

- [ ] **Step 7: Register in `api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from './projects/projects.module';
import { PhasesModule } from './phases/phases.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
    ProjectsModule,
    PhasesModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 8: Run tests**

```bash
cd api && npm run test:e2e -- --testPathPattern=phases
```

Expected: PASS — 2 tests passing.

- [ ] **Step 9: Commit**

```bash
cd api
git add src/phases/ test/phases.e2e-spec.ts src/app.module.ts
git commit -m "feat(api): add Phases module"
```

---

## Task 5: NestJS — Tickets Module

**Files:**
- Create: `api/src/tickets/ticket.entity.ts`
- Create: `api/src/tickets/tickets.service.ts`
- Create: `api/src/tickets/tickets.controller.ts`
- Create: `api/src/tickets/tickets.module.ts`
- Create: `api/test/tickets.e2e-spec.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Write failing e2e test**

Create `api/test/tickets.e2e-spec.ts`:

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from '../src/projects/projects.module';
import { PhasesModule } from '../src/phases/phases.module';
import { TicketsModule } from '../src/tickets/tickets.module';
import { Project } from '../src/projects/project.entity';
import { Phase } from '../src/phases/phase.entity';
import { Ticket } from '../src/tickets/ticket.entity';

describe('Tickets (e2e)', () => {
  let app: INestApplication;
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd api && npm run test:e2e -- --testPathPattern=tickets
```

Expected: FAIL — `Cannot find module '../src/tickets/tickets.module'`

- [ ] **Step 3: Create `api/src/tickets/ticket.entity.ts`**

```typescript
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Phase } from '../phases/phase.entity';

export type TicketStatus = 'pending' | 'in_progress' | 'blocked' | 'done';

@Entity()
export class Ticket {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  phaseId: string;

  @ManyToOne(() => Phase, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'phaseId' })
  phase: Phase;

  @Column()
  title: string;

  @Column('text')
  description: string;

  @Column('text')
  acceptanceCriteria: string;

  @Column({ default: 'pending' })
  status: TicketStatus;

  @Column('text', { nullable: true })
  blockedReason: string | null;

  @Column('text', { nullable: true })
  branch: string | null;

  @Column({ nullable: true })
  assignedAgent: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
```

- [ ] **Step 4: Create `api/src/tickets/tickets.service.ts`**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket } from './ticket.entity';

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(Ticket)
    private readonly repo: Repository<Ticket>,
  ) {}

  create(dto: { phaseId: string; title: string; description: string; acceptanceCriteria: string }): Promise<Ticket> {
    const ticket = this.repo.create(dto);
    return this.repo.save(ticket);
  }

  findByPhase(phaseId: string): Promise<Ticket[]> {
    return this.repo.find({ where: { phaseId }, order: { createdAt: 'ASC' } });
  }

  async findOne(id: string): Promise<Ticket> {
    const ticket = await this.repo.findOne({ where: { id } });
    if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
    return ticket;
  }

  async block(id: string, blockedReason: string): Promise<Ticket> {
    const ticket = await this.findOne(id);
    ticket.status = 'blocked';
    ticket.blockedReason = blockedReason;
    return this.repo.save(ticket);
  }

  async unblock(id: string, _answer: string): Promise<Ticket> {
    const ticket = await this.findOne(id);
    ticket.status = 'in_progress';
    ticket.blockedReason = null;
    return this.repo.save(ticket);
  }

  createMany(tickets: { phaseId: string; title: string; description: string; acceptanceCriteria: string }[]): Promise<Ticket[]> {
    const entities = this.repo.create(tickets);
    return this.repo.save(entities);
  }
}
```

- [ ] **Step 5: Create `api/src/tickets/tickets.controller.ts`**

```typescript
import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { TicketsService } from './tickets.service';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  create(@Body() dto: { phaseId: string; title: string; description: string; acceptanceCriteria: string }) {
    return this.ticketsService.create(dto);
  }

  @Get()
  findByPhase(@Query('phaseId') phaseId: string) {
    return this.ticketsService.findByPhase(phaseId);
  }

  @Patch(':id/block')
  block(@Param('id') id: string, @Body() dto: { blockedReason: string }) {
    return this.ticketsService.block(id, dto.blockedReason);
  }

  @Patch(':id/unblock')
  unblock(@Param('id') id: string, @Body() dto: { answer: string }) {
    return this.ticketsService.unblock(id, dto.answer);
  }
}
```

- [ ] **Step 6: Create `api/src/tickets/tickets.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Ticket } from './ticket.entity';
import { TicketsService } from './tickets.service';
import { TicketsController } from './tickets.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Ticket])],
  providers: [TicketsService],
  controllers: [TicketsController],
  exports: [TicketsService],
})
export class TicketsModule {}
```

- [ ] **Step 7: Register in `api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from './projects/projects.module';
import { PhasesModule } from './phases/phases.module';
import { TicketsModule } from './tickets/tickets.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
    ProjectsModule,
    PhasesModule,
    TicketsModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 8: Run tests**

```bash
cd api && npm run test:e2e -- --testPathPattern=tickets
```

Expected: PASS — 3 tests passing.

- [ ] **Step 9: Commit**

```bash
cd api
git add src/tickets/ test/tickets.e2e-spec.ts src/app.module.ts
git commit -m "feat(api): add Tickets module with block/unblock lifecycle"
```

---

## Task 6: NestJS — Notifications Module

**Files:**
- Create: `api/src/notifications/notification.entity.ts`
- Create: `api/src/notifications/notifications.service.ts`
- Create: `api/src/notifications/notifications.controller.ts`
- Create: `api/src/notifications/notifications.module.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Create `api/src/notifications/notification.entity.ts`**

```typescript
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity()
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  projectId: string;

  @Column({ nullable: true })
  ticketId: string | null;

  @Column('text')
  message: string;

  @Column({ default: false })
  read: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
```

- [ ] **Step 2: Create `api/src/notifications/notifications.service.ts`**

```typescript
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly repo: Repository<Notification>,
  ) {}

  create(dto: { projectId: string; ticketId?: string; message: string }): Promise<Notification> {
    const notification = this.repo.create(dto);
    return this.repo.save(notification);
  }

  findByProject(projectId: string): Promise<Notification[]> {
    return this.repo.find({ where: { projectId }, order: { createdAt: 'DESC' } });
  }

  countUnread(projectId: string): Promise<number> {
    return this.repo.count({ where: { projectId, read: false } });
  }

  async markRead(id: string): Promise<Notification> {
    await this.repo.update(id, { read: true });
    return this.repo.findOne({ where: { id } });
  }

  async markAllRead(projectId: string): Promise<void> {
    await this.repo.update({ projectId, read: false }, { read: true });
  }
}
```

- [ ] **Step 3: Create `api/src/notifications/notifications.controller.ts`**

```typescript
import { Controller, Get, Patch, Param, Query } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  findByProject(@Query('projectId') projectId: string) {
    return this.notificationsService.findByProject(projectId);
  }

  @Get('unread-count')
  countUnread(@Query('projectId') projectId: string) {
    return this.notificationsService.countUnread(projectId).then(count => ({ count }));
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string) {
    return this.notificationsService.markRead(id);
  }

  @Patch('mark-all-read')
  markAllRead(@Query('projectId') projectId: string) {
    return this.notificationsService.markAllRead(projectId);
  }
}
```

- [ ] **Step 4: Create `api/src/notifications/notifications.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from './notification.entity';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Notification])],
  providers: [NotificationsService],
  controllers: [NotificationsController],
  exports: [NotificationsService],
})
export class NotificationsModule {}
```

- [ ] **Step 5: Register in `api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from './projects/projects.module';
import { PhasesModule } from './phases/phases.module';
import { TicketsModule } from './tickets/tickets.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
    ProjectsModule,
    PhasesModule,
    TicketsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 6: Verify API starts cleanly**

```bash
cd api && npm run start:dev
```

Expected: starts with no errors, all 4 modules loaded.

- [ ] **Step 7: Commit**

```bash
cd api
git add src/notifications/ src/app.module.ts
git commit -m "feat(api): add Notifications module"
```

---

## Task 7: NestJS — Orchestrator WebSocket Gateway

**Files:**
- Create: `api/src/orchestrator/orchestrator.gateway.ts`
- Create: `api/src/orchestrator/orchestrator.module.ts`
- Modify: `api/src/app.module.ts`

- [ ] **Step 1: Create `api/src/orchestrator/orchestrator.gateway.ts`**

```typescript
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: 'http://localhost:5173' } })
export class OrchestratorGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private activeSessions = new Map<string, string>(); // socketId → projectId

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.activeSessions.delete(client.id);
    console.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join:project')
  handleJoinProject(@MessageBody() projectId: string, @ConnectedSocket() client: Socket) {
    client.join(`project:${projectId}`);
    this.activeSessions.set(client.id, projectId);
  }

  @SubscribeMessage('refinement:answer')
  handleRefinementAnswer(
    @MessageBody() payload: { projectId: string; answer: string },
    @ConnectedSocket() _client: Socket,
  ) {
    // Forwarded to orchestrator in Task 10 (jobs router integration)
    this.server
      .to(`project:${payload.projectId}`)
      .emit('refinement:answer:ack', { received: true });
  }

  emitToProject(projectId: string, event: string, data: unknown) {
    this.server.to(`project:${projectId}`).emit(event, data);
  }
}
```

- [ ] **Step 2: Create `api/src/orchestrator/orchestrator.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { OrchestratorGateway } from './orchestrator.gateway';

@Module({
  providers: [OrchestratorGateway],
  exports: [OrchestratorGateway],
})
export class OrchestratorModule {}
```

- [ ] **Step 3: Register in `api/src/app.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from './projects/projects.module';
import { PhasesModule } from './phases/phases.module';
import { TicketsModule } from './tickets/tickets.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
    ProjectsModule,
    PhasesModule,
    TicketsModule,
    NotificationsModule,
    OrchestratorModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 4: Verify gateway loads**

```bash
cd api && npm run start:dev
```

Expected: starts with no errors. WebSocket server is now listening on port 3000 alongside HTTP.

- [ ] **Step 5: Commit**

```bash
cd api
git add src/orchestrator/ src/app.module.ts
git commit -m "feat(api): add WebSocket OrchestratorGateway"
```

---

## Task 8: Python Orchestrator — FastAPI Scaffold + Schemas

**Files:**
- Create: `orchestrator/main.py`
- Create: `orchestrator/models/__init__.py`
- Create: `orchestrator/models/schemas.py`
- Create: `orchestrator/agents/__init__.py`
- Create: `orchestrator/routers/__init__.py`
- Create: `orchestrator/tests/conftest.py`

- [ ] **Step 1: Create `orchestrator/models/__init__.py`**

```python
```
(empty file)

- [ ] **Step 2: Create `orchestrator/models/schemas.py`**

```python
from pydantic import BaseModel
from typing import Optional, List


class RefineJobRequest(BaseModel):
    project_id: str
    raw_brief: str


class RefinedSpec(BaseModel):
    title: str
    goals: List[str]
    tech_stack: List[str]
    constraints: List[str]
    success_criteria: List[str]


class PlanJobRequest(BaseModel):
    project_id: str
    refined_spec: RefinedSpec


class TicketSchema(BaseModel):
    title: str
    description: str
    acceptance_criteria: str
    complexity: str  # 'small' | 'medium' | 'large'


class PhaseSchema(BaseModel):
    title: str
    order: int
    tickets: List[TicketSchema]


class ProjectPlan(BaseModel):
    phases: List[PhaseSchema]


class WsMessage(BaseModel):
    event: str
    data: dict
```

- [ ] **Step 3: Create `orchestrator/agents/__init__.py`**

```python
```
(empty file)

- [ ] **Step 4: Create `orchestrator/routers/__init__.py`**

```python
```
(empty file)

- [ ] **Step 5: Create `orchestrator/main.py`**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="auto-code orchestrator", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}
```

- [ ] **Step 6: Create `orchestrator/tests/conftest.py`**

```python
import pytest
from httpx import AsyncClient, ASGITransport
from main import app


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
```

- [ ] **Step 7: Write and run health check test**

Create `orchestrator/tests/test_health.py`:

```python
import pytest


@pytest.mark.asyncio
async def test_health(client):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

Run:
```bash
cd orchestrator && pytest tests/test_health.py -v
```

Expected: PASS — 1 test passing.

- [ ] **Step 8: Commit**

```bash
cd orchestrator
git add main.py models/ agents/ routers/ tests/
git commit -m "feat(orchestrator): bootstrap FastAPI app with schemas"
```

---

## Task 9: Python Orchestrator — Base Agent + Refinement Agent

**Files:**
- Create: `orchestrator/agents/base.py`
- Create: `orchestrator/agents/refinement.py`
- Create: `orchestrator/tests/test_refinement_agent.py`

- [ ] **Step 1: Write failing test**

Create `orchestrator/tests/test_refinement_agent.py`:

```python
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from agents.refinement import RefinementAgent
from models.schemas import RefinedSpec


@pytest.mark.asyncio
async def test_refinement_agent_produces_refined_spec():
    """Agent returns a RefinedSpec when given a raw brief."""
    messages_sent = []

    async def fake_callback(event: str, data: dict):
        messages_sent.append({"event": event, "data": data})

    mock_message = MagicMock()
    mock_message.content = [
        MagicMock(
            type="text",
            text='{"title":"Todo App","goals":["CRUD todos"],"tech_stack":["React","NestJS"],"constraints":[],"success_criteria":["User can add/remove todos"]}'
        )
    ]

    with patch("agents.refinement.anthropic.Anthropic") as MockAnthropic:
        mock_client = MagicMock()
        MockAnthropic.return_value = mock_client
        mock_client.messages.create.return_value = mock_message

        agent = RefinementAgent()
        result = await agent.run(
            {"project_id": "proj-1", "raw_brief": "Build a todo app"},
            fake_callback,
        )

    assert isinstance(result, RefinedSpec)
    assert result.title == "Todo App"
    assert len(messages_sent) >= 1
    assert any(m["event"] == "refinement:complete" for m in messages_sent)
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd orchestrator && pytest tests/test_refinement_agent.py -v
```

Expected: FAIL — `Cannot import RefinementAgent`

- [ ] **Step 3: Create `orchestrator/agents/base.py`**

```python
from abc import ABC, abstractmethod
from typing import Callable, Awaitable, Any


class BaseAgent(ABC):
    @abstractmethod
    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> Any:
        """
        Run the agent.

        Args:
            input: Job input data
            ws_callback: async fn(event, data) to stream messages back to NestJS
        Returns:
            Agent result (Pydantic model)
        """
        ...
```

- [ ] **Step 4: Create `orchestrator/agents/refinement.py`**

```python
import json
import os
import anthropic
from typing import Callable, Awaitable
from agents.base import BaseAgent
from models.schemas import RefinedSpec

SYSTEM_PROMPT = """You are a senior software architect helping refine project briefs.
Given a rough project brief, ask clarifying questions one at a time to understand:
- The core goals
- Target users
- Tech stack preferences
- Constraints (timeline, budget, complexity)
- Success criteria

Once you have enough information, respond with ONLY a JSON object matching this schema:
{
  "title": "string",
  "goals": ["string"],
  "tech_stack": ["string"],
  "constraints": ["string"],
  "success_criteria": ["string"]
}

If the brief is already detailed enough, skip questions and return the JSON immediately.
Always end your response with the JSON object wrapped in <spec> tags like: <spec>{...}</spec>
"""


class RefinementAgent(BaseAgent):
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> RefinedSpec:
        project_id = input["project_id"]
        raw_brief = input["raw_brief"]

        await ws_callback("refinement:started", {"project_id": project_id})

        messages = [{"role": "user", "content": f"Project brief:\n\n{raw_brief}"}]

        max_turns = 10
        for turn in range(max_turns):
            response = self.client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=1024,
                system=SYSTEM_PROMPT,
                messages=messages,
            )

            assistant_text = response.content[0].text

            # Check if spec is ready
            if "<spec>" in assistant_text:
                spec_json = assistant_text.split("<spec>")[1].split("</spec>")[0].strip()
                spec_data = json.loads(spec_json)
                spec = RefinedSpec(**spec_data)
                await ws_callback("refinement:complete", {
                    "project_id": project_id,
                    "spec": spec.model_dump(),
                })
                return spec

            # Agent has a question — stream it to frontend
            await ws_callback("refinement:question", {
                "project_id": project_id,
                "question": assistant_text,
                "turn": turn,
            })

            # Wait for answer (in real flow, NestJS receives the answer via WS and calls back)
            # For now: raise to indicate the job needs user input
            raise NeedsUserInputError(question=assistant_text, project_id=project_id)

        raise RuntimeError("Refinement agent exceeded max turns without producing a spec")


class NeedsUserInputError(Exception):
    def __init__(self, question: str, project_id: str):
        self.question = question
        self.project_id = project_id
        super().__init__(f"Agent needs input for project {project_id}: {question}")
```

- [ ] **Step 5: Run test to verify it passes**

```bash
cd orchestrator && pytest tests/test_refinement_agent.py -v
```

Expected: PASS — 1 test passing.

- [ ] **Step 6: Commit**

```bash
cd orchestrator
git add agents/base.py agents/refinement.py tests/test_refinement_agent.py
git commit -m "feat(orchestrator): add BaseAgent and RefinementAgent"
```

---

## Task 10: Python Orchestrator — Planner Agent

**Files:**
- Create: `orchestrator/agents/planner.py`
- Create: `orchestrator/tests/test_planner_agent.py`

- [ ] **Step 1: Write failing test**

Create `orchestrator/tests/test_planner_agent.py`:

```python
import pytest
from unittest.mock import MagicMock, patch
from agents.planner import PlannerAgent
from models.schemas import RefinedSpec, ProjectPlan


@pytest.mark.asyncio
async def test_planner_produces_phases_and_tickets():
    messages_sent = []

    async def fake_callback(event: str, data: dict):
        messages_sent.append({"event": event, "data": data})

    plan_json = {
        "phases": [
            {
                "title": "Phase 1: Setup",
                "order": 1,
                "tickets": [
                    {
                        "title": "Init repo",
                        "description": "Create monorepo structure",
                        "acceptance_criteria": "docker compose up works",
                        "complexity": "small"
                    }
                ]
            }
        ]
    }

    mock_message = MagicMock()
    mock_message.content = [MagicMock(type="text", text=f"<plan>{__import__('json').dumps(plan_json)}</plan>")]

    with patch("agents.planner.anthropic.Anthropic") as MockAnthropic:
        mock_client = MagicMock()
        MockAnthropic.return_value = mock_client
        mock_client.messages.create.return_value = mock_message

        agent = PlannerAgent()
        spec = RefinedSpec(
            title="Todo App",
            goals=["CRUD todos"],
            tech_stack=["React", "NestJS"],
            constraints=[],
            success_criteria=["User can add/remove todos"],
        )
        result = await agent.run(
            {"project_id": "proj-1", "refined_spec": spec},
            fake_callback,
        )

    assert isinstance(result, ProjectPlan)
    assert len(result.phases) == 1
    assert len(result.phases[0].tickets) == 1
    assert any(m["event"] == "planning:complete" for m in messages_sent)
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd orchestrator && pytest tests/test_planner_agent.py -v
```

Expected: FAIL — `Cannot import PlannerAgent`

- [ ] **Step 3: Create `orchestrator/agents/planner.py`**

```python
import json
import os
import anthropic
from typing import Callable, Awaitable
from agents.base import BaseAgent
from models.schemas import RefinedSpec, ProjectPlan

SYSTEM_PROMPT = """You are a senior software architect creating a development plan.
Given a validated project spec, break the project into phases, then break each phase into tickets.

Each ticket must have:
- title: short imperative title
- description: what needs to be done
- acceptance_criteria: how to verify it is done
- complexity: one of 'small', 'medium', 'large'

Return ONLY a JSON object wrapped in <plan> tags:
<plan>
{
  "phases": [
    {
      "title": "Phase N: Name",
      "order": N,
      "tickets": [...]
    }
  ]
}
</plan>

Rules:
- Phases should be logical milestones (e.g., Setup, Auth, Core Features, Testing)
- Tickets should be small enough to complete in 1-4 hours
- Order phases from foundation to features
"""


class PlannerAgent(BaseAgent):
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))

    async def run(
        self,
        input: dict,
        ws_callback: Callable[[str, dict], Awaitable[None]],
    ) -> ProjectPlan:
        project_id = input["project_id"]
        spec: RefinedSpec = input["refined_spec"]

        await ws_callback("planning:started", {"project_id": project_id})

        spec_text = json.dumps(spec.model_dump(), indent=2)

        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=4096,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": f"Project spec:\n\n{spec_text}"}],
        )

        text = response.content[0].text

        if "<plan>" not in text:
            raise RuntimeError("PlannerAgent: model did not return a <plan> block")

        plan_json = text.split("<plan>")[1].split("</plan>")[0].strip()
        plan_data = json.loads(plan_json)
        plan = ProjectPlan(**plan_data)

        await ws_callback("planning:complete", {
            "project_id": project_id,
            "plan": plan.model_dump(),
        })

        return plan
```

- [ ] **Step 4: Run test to verify it passes**

```bash
cd orchestrator && pytest tests/test_planner_agent.py -v
```

Expected: PASS — 1 test passing.

- [ ] **Step 5: Commit**

```bash
cd orchestrator
git add agents/planner.py tests/test_planner_agent.py
git commit -m "feat(orchestrator): add PlannerAgent"
```

---

## Task 11: Python Orchestrator — Jobs Router + NestJS Integration

**Files:**
- Create: `orchestrator/routers/jobs.py`
- Modify: `orchestrator/main.py`
- Modify: `api/src/projects/projects.controller.ts` (add trigger endpoint)

- [ ] **Step 1: Create `orchestrator/routers/jobs.py`**

```python
import httpx
import os
from fastapi import APIRouter, BackgroundTasks, HTTPException
from models.schemas import RefineJobRequest, PlanJobRequest, RefinedSpec
from agents.refinement import RefinementAgent, NeedsUserInputError
from agents.planner import PlannerAgent

router = APIRouter(prefix="/jobs", tags=["jobs"])

NESTJS_URL = os.environ.get("NESTJS_URL", "http://api:3000")


async def emit_to_nestjs(event: str, data: dict):
    """Send event to NestJS which forwards it to the React client via WebSocket."""
    async with httpx.AsyncClient() as client:
        try:
            await client.post(
                f"{NESTJS_URL}/internal/emit",
                json={"event": event, "data": data},
                timeout=5.0,
            )
        except Exception as e:
            print(f"Failed to emit {event} to NestJS: {e}")


@router.post("/refine")
async def start_refinement(body: RefineJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_refinement, body)
    return {"status": "started", "project_id": body.project_id}


async def _run_refinement(body: RefineJobRequest):
    agent = RefinementAgent()
    try:
        spec = await agent.run(
            {"project_id": body.project_id, "raw_brief": body.raw_brief},
            emit_to_nestjs,
        )
        # Automatically start planning after refinement
        await _run_planning(PlanJobRequest(project_id=body.project_id, refined_spec=spec))
    except NeedsUserInputError as e:
        await emit_to_nestjs("refinement:question", {
            "project_id": e.project_id,
            "question": e.question,
        })


@router.post("/plan")
async def start_planning(body: PlanJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_planning, body)
    return {"status": "started", "project_id": body.project_id}


async def _run_planning(body: PlanJobRequest):
    agent = PlannerAgent()
    await agent.run(
        {"project_id": body.project_id, "refined_spec": body.refined_spec},
        emit_to_nestjs,
    )
```

- [ ] **Step 2: Register router in `orchestrator/main.py`**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.jobs import router as jobs_router

app = FastAPI(title="auto-code orchestrator", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(jobs_router)


@app.get("/health")
async def health():
    return {"status": "ok"}
```

- [ ] **Step 3: Add internal emit endpoint to NestJS**

Create `api/src/orchestrator/orchestrator.controller.ts`:

```typescript
import { Controller, Post, Body } from '@nestjs/common';
import { OrchestratorGateway } from './orchestrator.gateway';
import { ProjectsService } from '../projects/projects.service';
import { PhasesService } from '../phases/phases.service';
import { TicketsService } from '../tickets/tickets.service';
import { NotificationsService } from '../notifications/notifications.service';

@Controller('internal')
export class OrchestratorController {
  constructor(
    private readonly gateway: OrchestratorGateway,
    private readonly projectsService: ProjectsService,
    private readonly phasesService: PhasesService,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post('emit')
  async handleEmit(@Body() body: { event: string; data: Record<string, unknown> }) {
    const { event, data } = body;
    const projectId = data.project_id as string;

    if (event === 'refinement:complete') {
      const spec = data.spec as Record<string, unknown>;
      await this.projectsService.update(projectId, {
        refinedSpec: JSON.stringify(spec),
        status: 'planning',
      });
    }

    if (event === 'planning:complete') {
      const plan = data.plan as { phases: Array<{ title: string; order: number; tickets: Array<{ title: string; description: string; acceptance_criteria: string }> }> };
      for (const phaseData of plan.phases) {
        const phase = await this.phasesService.create({
          projectId,
          title: phaseData.title,
          order: phaseData.order,
        });
        await this.ticketsService.createMany(
          phaseData.tickets.map(t => ({
            phaseId: phase.id,
            title: t.title,
            description: t.description,
            acceptanceCriteria: t.acceptance_criteria,
          })),
        );
      }
      await this.projectsService.update(projectId, { status: 'active' });
      await this.notificationsService.create({
        projectId,
        message: 'Planning complete! Your project board is ready.',
      });
    }

    if (event === 'refinement:question') {
      await this.notificationsService.create({
        projectId,
        message: `Agent needs your input: ${data.question}`,
      });
    }

    // Forward to React clients via WebSocket
    this.gateway.emitToProject(projectId, event, data);

    return { ok: true };
  }
}
```

- [ ] **Step 4: Update `api/src/orchestrator/orchestrator.module.ts`**

```typescript
import { Module } from '@nestjs/common';
import { OrchestratorGateway } from './orchestrator.gateway';
import { OrchestratorController } from './orchestrator.controller';
import { ProjectsModule } from '../projects/projects.module';
import { PhasesModule } from '../phases/phases.module';
import { TicketsModule } from '../tickets/tickets.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [ProjectsModule, PhasesModule, TicketsModule, NotificationsModule],
  providers: [OrchestratorGateway],
  controllers: [OrchestratorController],
  exports: [OrchestratorGateway],
})
export class OrchestratorModule {}
```

- [ ] **Step 5: Add trigger to `api/src/projects/projects.controller.ts`**

Add this method to the existing `ProjectsController`:

```typescript
import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

// Add HttpService to constructor and module
// In projects.module.ts add HttpModule to imports

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly httpService: HttpService,
  ) {}

  @Post()
  async create(@Body() dto: CreateProjectDto) {
    const project = await this.projectsService.create(dto);
    // Trigger orchestrator asynchronously
    const orchestratorUrl = process.env.ORCHESTRATOR_URL || 'http://localhost:8001';
    firstValueFrom(
      this.httpService.post(`${orchestratorUrl}/jobs/refine`, {
        project_id: project.id,
        raw_brief: project.rawBrief,
      })
    ).catch(err => console.error('Failed to trigger orchestrator:', err));
    return project;
  }

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }
}
```

- [ ] **Step 6: Update `api/src/projects/projects.module.ts` to add HttpModule**

```typescript
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { Project } from './project.entity';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Project]), HttpModule],
  providers: [ProjectsService],
  controllers: [ProjectsController],
  exports: [ProjectsService],
})
export class ProjectsModule {}
```

- [ ] **Step 7: Install axios module in NestJS**

```bash
cd api && npm install @nestjs/axios axios
```

- [ ] **Step 8: Verify all tests still pass**

```bash
cd api && npm run test:e2e
cd ../orchestrator && pytest tests/ -v
```

Expected: all tests green.

- [ ] **Step 9: Commit**

```bash
git add orchestrator/routers/ orchestrator/main.py api/src/orchestrator/ api/src/projects/
git commit -m "feat: wire orchestrator jobs router and NestJS emit endpoint"
```

---

## Task 12: React App Scaffold

**Files:**
- Create: `web/package.json` (via Vite scaffold)
- Create: `web/vite.config.ts`
- Create: `web/tailwind.config.ts`
- Create: `web/src/main.tsx`
- Create: `web/src/App.tsx`
- Create: `web/src/lib/api.ts`
- Create: `web/src/lib/socket.ts`

- [ ] **Step 1: Scaffold Vite React app**

```bash
cd web
npm create vite@latest . -- --template react-ts
npm install
```

- [ ] **Step 2: Install dependencies**

```bash
cd web
npm install tailwindcss @tailwindcss/vite @tanstack/react-query axios socket.io-client react-router-dom
npm install -D @types/node vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
npx shadcn@latest init
# When prompted: select Default style, Zinc color, CSS variables: yes
```

- [ ] **Step 3: Replace `web/vite.config.ts`**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: { port: 5173 },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.ts'],
    globals: true,
  },
})
```

- [ ] **Step 4: Create `web/src/__tests__/setup.ts`**

```typescript
import '@testing-library/jest-dom'
```

- [ ] **Step 5: Create `web/src/lib/api.ts`**

```typescript
import axios from 'axios'

export const api = axios.create({
  baseURL: 'http://localhost:3000',
  headers: { 'Content-Type': 'application/json' },
})

export interface Project {
  id: string
  title: string
  rawBrief: string
  refinedSpec: string | null
  status: 'draft' | 'refining' | 'planning' | 'active' | 'done'
  createdAt: string
}

export interface Phase {
  id: string
  projectId: string
  title: string
  order: number
  status: 'pending' | 'in_progress' | 'done'
}

export interface Ticket {
  id: string
  phaseId: string
  title: string
  description: string
  acceptanceCriteria: string
  status: 'pending' | 'in_progress' | 'blocked' | 'done'
  blockedReason: string | null
  createdAt: string
}

export interface Notification {
  id: string
  projectId: string
  ticketId: string | null
  message: string
  read: boolean
  createdAt: string
}

export const projectsApi = {
  list: () => api.get<Project[]>('/projects').then(r => r.data),
  get: (id: string) => api.get<Project>(`/projects/${id}`).then(r => r.data),
  create: (data: { title: string; rawBrief: string }) =>
    api.post<Project>('/projects', data).then(r => r.data),
}

export const phasesApi = {
  listByProject: (projectId: string) =>
    api.get<Phase[]>(`/phases?projectId=${projectId}`).then(r => r.data),
}

export const ticketsApi = {
  listByPhase: (phaseId: string) =>
    api.get<Ticket[]>(`/tickets?phaseId=${phaseId}`).then(r => r.data),
  unblock: (id: string, answer: string) =>
    api.patch<Ticket>(`/tickets/${id}/unblock`, { answer }).then(r => r.data),
}

export const notificationsApi = {
  list: (projectId: string) =>
    api.get<Notification[]>(`/notifications?projectId=${projectId}`).then(r => r.data),
  unreadCount: (projectId: string) =>
    api.get<{ count: number }>(`/notifications/unread-count?projectId=${projectId}`).then(r => r.data.count),
  markRead: (id: string) =>
    api.patch<Notification>(`/notifications/${id}/read`).then(r => r.data),
  markAllRead: (projectId: string) =>
    api.patch(`/notifications/mark-all-read?projectId=${projectId}`),
}
```

- [ ] **Step 6: Create `web/src/lib/socket.ts`**

```typescript
import { io, Socket } from 'socket.io-client'

let socket: Socket | null = null

export function getSocket(): Socket {
  if (!socket) {
    socket = io('http://localhost:3000', { autoConnect: false })
  }
  return socket
}

export function joinProject(projectId: string): void {
  const s = getSocket()
  if (!s.connected) s.connect()
  s.emit('join:project', projectId)
}

export function disconnectSocket(): void {
  if (socket?.connected) {
    socket.disconnect()
  }
}
```

- [ ] **Step 7: Create `web/src/App.tsx`**

```typescript
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { NewProject } from './pages/NewProject'
import { ProjectBoard } from './pages/ProjectBoard'
import { Roadmap } from './pages/Roadmap'
import { Notifications } from './pages/Notifications'

const queryClient = new QueryClient()

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/new" element={<NewProject />} />
            <Route path="/projects/:id/board" element={<ProjectBoard />} />
            <Route path="/projects/:id/roadmap" element={<Roadmap />} />
            <Route path="/projects/:id/notifications" element={<Notifications />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
```

- [ ] **Step 8: Commit**

```bash
cd web
git add .
git commit -m "feat(web): scaffold React app with Vite, Tailwind, shadcn, routing"
```

---

## Task 13: React — Layout + Home Page

**Files:**
- Create: `web/src/components/Layout.tsx`
- Create: `web/src/components/NotificationBell.tsx`
- Create: `web/src/hooks/useProjects.ts`
- Create: `web/src/pages/Home.tsx`
- Create: `web/src/__tests__/Home.test.tsx`

- [ ] **Step 1: Write failing test**

Create `web/src/__tests__/Home.test.tsx`:

```typescript
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { Home } from '../pages/Home'
import * as api from '../lib/api'

vi.mock('../lib/api', () => ({
  projectsApi: {
    list: vi.fn(),
  },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

it('shows empty state when no projects', async () => {
  vi.mocked(api.projectsApi.list).mockResolvedValue([])
  render(<Home />, { wrapper })
  expect(await screen.findByText(/no projects yet/i)).toBeInTheDocument()
})

it('shows project list when projects exist', async () => {
  vi.mocked(api.projectsApi.list).mockResolvedValue([
    { id: '1', title: 'My App', rawBrief: 'brief', refinedSpec: null, status: 'draft', createdAt: new Date().toISOString() },
  ])
  render(<Home />, { wrapper })
  expect(await screen.findByText('My App')).toBeInTheDocument()
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd web && npx vitest run src/__tests__/Home.test.tsx
```

Expected: FAIL — `Cannot find module '../pages/Home'`

- [ ] **Step 3: Create `web/src/hooks/useProjects.ts`**

```typescript
import { useQuery } from '@tanstack/react-query'
import { projectsApi } from '../lib/api'

export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  })
}
```

- [ ] **Step 4: Create `web/src/pages/Home.tsx`**

```typescript
import { Link } from 'react-router-dom'
import { useProjects } from '../hooks/useProjects'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export function Home() {
  const { data: projects, isLoading } = useProjects()

  if (isLoading) return <div className="p-8 text-muted-foreground">Loading...</div>

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Projects</h1>
        <Button asChild>
          <Link to="/new">New Project</Link>
        </Button>
      </div>

      {!projects?.length ? (
        <div className="text-center py-24 text-muted-foreground">
          <p className="text-lg">No projects yet.</p>
          <p className="mt-2">Create your first project to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {projects.map(project => (
            <Card key={project.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{project.title}</CardTitle>
                  <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
                    {project.status}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2">{project.rawBrief}</CardDescription>
                <div className="flex gap-2 mt-2">
                  <Link to={`/projects/${project.id}/board`} className="text-sm text-primary hover:underline">
                    Board
                  </Link>
                  <Link to={`/projects/${project.id}/roadmap`} className="text-sm text-primary hover:underline">
                    Roadmap
                  </Link>
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 5: Create `web/src/components/NotificationBell.tsx`**

```typescript
import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { notificationsApi } from '../lib/api'
import { Button } from '@/components/ui/button'

interface Props {
  projectId?: string
}

export function NotificationBell({ projectId }: Props) {
  const { data: count = 0 } = useQuery({
    queryKey: ['notifications', 'unread', projectId],
    queryFn: () => projectId ? notificationsApi.unreadCount(projectId) : Promise.resolve(0),
    enabled: !!projectId,
    refetchInterval: 10000,
  })

  return (
    <Button variant="ghost" size="icon" asChild className="relative">
      <Link to={projectId ? `/projects/${projectId}/notifications` : '/'}>
        <Bell className="h-5 w-5" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
            {count}
          </span>
        )}
      </Link>
    </Button>
  )
}
```

- [ ] **Step 6: Create `web/src/components/Layout.tsx`**

```typescript
import { Outlet, Link, useParams } from 'react-router-dom'
import { NotificationBell } from './NotificationBell'

export function Layout() {
  const params = useParams<{ id?: string }>()
  const projectId = params.id

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b px-8 py-4 flex items-center justify-between">
        <Link to="/" className="font-bold text-xl">auto-code</Link>
        <div className="flex items-center gap-2">
          <NotificationBell projectId={projectId} />
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
```

- [ ] **Step 7: Run tests**

```bash
cd web && npx vitest run src/__tests__/Home.test.tsx
```

Expected: PASS — 2 tests passing.

- [ ] **Step 8: Commit**

```bash
cd web
git add src/components/Layout.tsx src/components/NotificationBell.tsx src/hooks/useProjects.ts src/pages/Home.tsx src/__tests__/Home.test.tsx
git commit -m "feat(web): add Layout, Home page, NotificationBell"
```

---

## Task 14: React — New Project Page + Refinement Chat

**Files:**
- Create: `web/src/pages/NewProject.tsx`
- Create: `web/src/components/RefinementChat.tsx`
- Create: `web/src/__tests__/RefinementChat.test.tsx`

- [ ] **Step 1: Write failing test**

Create `web/src/__tests__/RefinementChat.test.tsx`:

```typescript
import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { RefinementChat } from '../components/RefinementChat'

it('renders brief input and submit button', () => {
  render(
    <RefinementChat
      projectId="proj-1"
      onComplete={vi.fn()}
    />
  )
  expect(screen.getByPlaceholderText(/describe your project/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /submit/i })).toBeInTheDocument()
})

it('shows agent question when received via callback', async () => {
  let onQuestion: ((q: string) => void) | undefined
  const { rerender } = render(
    <RefinementChat
      projectId="proj-1"
      onComplete={vi.fn()}
    />
  )
  // Simulate receiving a question
  rerender(
    <RefinementChat
      projectId="proj-1"
      onComplete={vi.fn()}
      simulatedQuestion="What tech stack do you prefer?"
    />
  )
  expect(await screen.findByText(/what tech stack do you prefer/i)).toBeInTheDocument()
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd web && npx vitest run src/__tests__/RefinementChat.test.tsx
```

Expected: FAIL — `Cannot find module '../components/RefinementChat'`

- [ ] **Step 3: Create `web/src/components/RefinementChat.tsx`**

```typescript
import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { getSocket, joinProject } from '../lib/socket'

interface Message {
  role: 'user' | 'agent'
  content: string
}

interface Props {
  projectId: string
  onComplete: (spec: Record<string, unknown>) => void
  simulatedQuestion?: string  // for testing only
}

export function RefinementChat({ projectId, onComplete, simulatedQuestion }: Props) {
  const [brief, setBrief] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [answer, setAnswer] = useState('')
  const [waitingForAnswer, setWaitingForAnswer] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (simulatedQuestion) {
      setMessages(prev => [...prev, { role: 'agent', content: simulatedQuestion }])
      setWaitingForAnswer(true)
    }
  }, [simulatedQuestion])

  useEffect(() => {
    if (!submitted) return
    const socket = getSocket()
    joinProject(projectId)

    socket.on('refinement:question', (data: { question: string }) => {
      setMessages(prev => [...prev, { role: 'agent', content: data.question }])
      setWaitingForAnswer(true)
    })

    socket.on('refinement:complete', (data: { spec: Record<string, unknown> }) => {
      setMessages(prev => [...prev, { role: 'agent', content: 'Great! I have everything I need. Generating your project plan...' }])
      setWaitingForAnswer(false)
      onComplete(data.spec)
    })

    return () => {
      socket.off('refinement:question')
      socket.off('refinement:complete')
    }
  }, [submitted, projectId, onComplete])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  function handleSubmitBrief() {
    if (!brief.trim()) return
    setMessages([{ role: 'user', content: brief }])
    setSubmitted(true)
  }

  function handleSendAnswer() {
    if (!answer.trim()) return
    setMessages(prev => [...prev, { role: 'user', content: answer }])
    getSocket().emit('refinement:answer', { projectId, answer })
    setAnswer('')
    setWaitingForAnswer(false)
  }

  if (!submitted) {
    return (
      <div className="space-y-4">
        <Textarea
          placeholder="Describe your project idea..."
          value={brief}
          onChange={e => setBrief(e.target.value)}
          rows={6}
          className="resize-none"
        />
        <Button onClick={handleSubmitBrief} disabled={!brief.trim()}>
          Submit
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="border rounded-lg p-4 h-96 overflow-y-auto space-y-3 bg-muted/20">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background border'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {!waitingForAnswer && messages.length > 0 && messages[messages.length - 1].role === 'user' && (
          <div className="text-xs text-muted-foreground text-center animate-pulse">Agent is thinking...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {waitingForAnswer && (
        <div className="flex gap-2">
          <Input
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            placeholder="Your answer..."
            onKeyDown={e => e.key === 'Enter' && handleSendAnswer()}
          />
          <Button onClick={handleSendAnswer} disabled={!answer.trim()}>
            Send
          </Button>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Create `web/src/pages/NewProject.tsx`**

```typescript
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RefinementChat } from '../components/RefinementChat'
import { projectsApi } from '../lib/api'

export function NewProject() {
  const [title, setTitle] = useState('')
  const [projectId, setProjectId] = useState<string | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: (data: { title: string; rawBrief: string }) => projectsApi.create(data),
    onSuccess: project => {
      setProjectId(project.id)
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  function handleBriefSubmit(brief: string) {
    if (!title.trim()) return
    createMutation.mutate({ title, rawBrief: brief })
  }

  function handleRefinementComplete() {
    if (projectId) navigate(`/projects/${projectId}/board`)
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">New Project</h1>

      {!projectId ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">Project Name</Label>
            <Input
              id="title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="My Awesome App"
            />
          </div>

          <div className="space-y-2">
            <Label>Project Brief</Label>
            <p className="text-sm text-muted-foreground">
              Describe your idea — the agent will ask clarifying questions to refine it.
            </p>
            <RefinementChat
              projectId="pending"
              onComplete={() => {}}
            />
          </div>
        </div>
      ) : (
        <RefinementChat
          projectId={projectId}
          onComplete={handleRefinementComplete}
        />
      )}
    </div>
  )
}
```

- [ ] **Step 5: Run tests**

```bash
cd web && npx vitest run src/__tests__/RefinementChat.test.tsx
```

Expected: PASS — 2 tests passing.

- [ ] **Step 6: Commit**

```bash
cd web
git add src/pages/NewProject.tsx src/components/RefinementChat.tsx src/__tests__/RefinementChat.test.tsx
git commit -m "feat(web): add NewProject page and RefinementChat component"
```

---

## Task 15: React — Project Board Page

**Files:**
- Create: `web/src/hooks/useBoard.ts`
- Create: `web/src/components/TicketCard.tsx`
- Create: `web/src/components/PhaseColumn.tsx`
- Create: `web/src/pages/ProjectBoard.tsx`
- Create: `web/src/__tests__/TicketCard.test.tsx`

- [ ] **Step 1: Write failing test**

Create `web/src/__tests__/TicketCard.test.tsx`:

```typescript
import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import { TicketCard } from '../components/TicketCard'
import type { Ticket } from '../lib/api'

const baseTicket: Ticket = {
  id: 't1',
  phaseId: 'p1',
  title: 'Setup repo',
  description: 'Initialize the monorepo',
  acceptanceCriteria: 'docker compose up works',
  status: 'pending',
  blockedReason: null,
  createdAt: new Date().toISOString(),
}

it('renders ticket title and status', () => {
  render(<TicketCard ticket={baseTicket} onUnblock={vi.fn()} />)
  expect(screen.getByText('Setup repo')).toBeInTheDocument()
  expect(screen.getByText('pending')).toBeInTheDocument()
})

it('shows blocked reason and answer input when blocked', () => {
  render(
    <TicketCard
      ticket={{ ...baseTicket, status: 'blocked', blockedReason: 'What DB to use?' }}
      onUnblock={vi.fn()}
    />
  )
  expect(screen.getByText(/what db to use/i)).toBeInTheDocument()
  expect(screen.getByPlaceholderText(/your answer/i)).toBeInTheDocument()
})

it('calls onUnblock with answer when submitted', () => {
  const onUnblock = vi.fn()
  render(
    <TicketCard
      ticket={{ ...baseTicket, status: 'blocked', blockedReason: 'Question?' }}
      onUnblock={onUnblock}
    />
  )
  fireEvent.change(screen.getByPlaceholderText(/your answer/i), { target: { value: 'SQLite' } })
  fireEvent.click(screen.getByRole('button', { name: /answer/i }))
  expect(onUnblock).toHaveBeenCalledWith('t1', 'SQLite')
})
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd web && npx vitest run src/__tests__/TicketCard.test.tsx
```

Expected: FAIL — `Cannot find module '../components/TicketCard'`

- [ ] **Step 3: Create `web/src/components/TicketCard.tsx`**

```typescript
import { useState } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { Ticket } from '../lib/api'

const statusColors: Record<Ticket['status'], 'default' | 'secondary' | 'destructive' | 'outline'> = {
  pending: 'secondary',
  in_progress: 'default',
  blocked: 'destructive',
  done: 'outline',
}

interface Props {
  ticket: Ticket
  onUnblock: (ticketId: string, answer: string) => void
}

export function TicketCard({ ticket, onUnblock }: Props) {
  const [answer, setAnswer] = useState('')

  return (
    <Card className={ticket.status === 'blocked' ? 'border-destructive' : ''}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-medium">{ticket.title}</CardTitle>
          <Badge variant={statusColors[ticket.status]} className="shrink-0 text-xs">
            {ticket.status}
          </Badge>
        </div>
      </CardHeader>
      {ticket.status === 'blocked' && ticket.blockedReason && (
        <CardContent className="space-y-2">
          <p className="text-xs text-destructive font-medium">Agent needs your input:</p>
          <p className="text-sm">{ticket.blockedReason}</p>
          <div className="flex gap-2">
            <Input
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              placeholder="Your answer..."
              className="text-sm"
              onKeyDown={e => e.key === 'Enter' && answer.trim() && onUnblock(ticket.id, answer)}
            />
            <Button
              size="sm"
              disabled={!answer.trim()}
              onClick={() => onUnblock(ticket.id, answer)}
            >
              Answer
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  )
}
```

- [ ] **Step 4: Create `web/src/hooks/useBoard.ts`**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { phasesApi, ticketsApi } from '../lib/api'

export function useBoard(projectId: string) {
  const phases = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phasesApi.listByProject(projectId),
    enabled: !!projectId,
  })

  const queryClient = useQueryClient()
  const unblockMutation = useMutation({
    mutationFn: ({ ticketId, answer }: { ticketId: string; answer: string }) =>
      ticketsApi.unblock(ticketId, answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
  })

  return { phases, unblockMutation }
}

export function useTickets(phaseId: string) {
  return useQuery({
    queryKey: ['tickets', phaseId],
    queryFn: () => ticketsApi.listByPhase(phaseId),
    enabled: !!phaseId,
  })
}
```

- [ ] **Step 5: Create `web/src/components/PhaseColumn.tsx`**

```typescript
import type { Phase } from '../lib/api'
import { useTickets } from '../hooks/useBoard'
import { TicketCard } from './TicketCard'
import { Badge } from '@/components/ui/badge'

interface Props {
  phase: Phase
  onUnblock: (ticketId: string, answer: string) => void
}

export function PhaseColumn({ phase, onUnblock }: Props) {
  const { data: tickets = [], isLoading } = useTickets(phase.id)

  return (
    <div className="flex-shrink-0 w-72">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">{phase.title}</h3>
        <Badge variant="outline" className="text-xs">{tickets.length}</Badge>
      </div>
      <div className="space-y-2">
        {isLoading ? (
          <div className="text-xs text-muted-foreground">Loading...</div>
        ) : tickets.length === 0 ? (
          <div className="text-xs text-muted-foreground italic">No tickets</div>
        ) : (
          tickets.map(ticket => (
            <TicketCard key={ticket.id} ticket={ticket} onUnblock={onUnblock} />
          ))
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Create `web/src/pages/ProjectBoard.tsx`**

```typescript
import { useParams } from 'react-router-dom'
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useBoard } from '../hooks/useBoard'
import { PhaseColumn } from '../components/PhaseColumn'
import { projectsApi } from '../lib/api'
import { joinProject, getSocket } from '../lib/socket'

export function ProjectBoard() {
  const { id: projectId } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: !!projectId,
  })
  const { phases, unblockMutation } = useBoard(projectId!)

  useEffect(() => {
    if (!projectId) return
    joinProject(projectId)
    const socket = getSocket()

    socket.on('planning:complete', () => {
      queryClient.invalidateQueries({ queryKey: ['phases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    })

    return () => { socket.off('planning:complete') }
  }, [projectId, queryClient])

  if (!projectId) return null

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{project?.title ?? 'Project Board'}</h1>
        {project?.status === 'planning' && (
          <p className="text-sm text-muted-foreground mt-1 animate-pulse">
            Agent is generating your plan...
          </p>
        )}
      </div>

      {phases.data?.length === 0 && project?.status !== 'planning' ? (
        <div className="text-center py-24 text-muted-foreground">
          <p>No phases yet. Complete the refinement to generate a plan.</p>
        </div>
      ) : (
        <div className="flex gap-6 overflow-x-auto pb-6">
          {phases.data?.map(phase => (
            <PhaseColumn
              key={phase.id}
              phase={phase}
              onUnblock={(ticketId, answer) =>
                unblockMutation.mutate({ ticketId, answer })
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 7: Run tests**

```bash
cd web && npx vitest run src/__tests__/TicketCard.test.tsx
```

Expected: PASS — 3 tests passing.

- [ ] **Step 8: Commit**

```bash
cd web
git add src/hooks/useBoard.ts src/components/TicketCard.tsx src/components/PhaseColumn.tsx src/pages/ProjectBoard.tsx src/__tests__/TicketCard.test.tsx
git commit -m "feat(web): add ProjectBoard, PhaseColumn, TicketCard with block/unblock"
```

---

## Task 16: React — Roadmap + Notifications Pages

**Files:**
- Create: `web/src/components/RoadmapTimeline.tsx`
- Create: `web/src/hooks/useNotifications.ts`
- Create: `web/src/pages/Roadmap.tsx`
- Create: `web/src/pages/Notifications.tsx`

- [ ] **Step 1: Create `web/src/hooks/useNotifications.ts`**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from '../lib/api'

export function useNotifications(projectId: string) {
  const queryClient = useQueryClient()

  const notifications = useQuery({
    queryKey: ['notifications', projectId],
    queryFn: () => notificationsApi.list(projectId),
    enabled: !!projectId,
    refetchInterval: 15000,
  })

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', projectId] })
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread', projectId] })
    },
  })

  const markAllRead = useMutation({
    mutationFn: () => notificationsApi.markAllRead(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', projectId] })
      queryClient.invalidateQueries({ queryKey: ['notifications', 'unread', projectId] })
    },
  })

  return { notifications, markRead, markAllRead }
}
```

- [ ] **Step 2: Create `web/src/components/RoadmapTimeline.tsx`**

```typescript
import type { Phase } from '../lib/api'

interface Props {
  phases: Phase[]
}

const statusLabel: Record<Phase['status'], string> = {
  pending: 'Not started',
  in_progress: 'In progress',
  done: 'Complete',
}

const statusBarColor: Record<Phase['status'], string> = {
  pending: 'bg-muted',
  in_progress: 'bg-primary',
  done: 'bg-green-500',
}

export function RoadmapTimeline({ phases }: Props) {
  if (!phases.length) {
    return <p className="text-muted-foreground text-sm">No phases yet.</p>
  }

  return (
    <div className="space-y-6">
      {phases.map((phase, index) => (
        <div key={phase.id} className="flex gap-4 items-start">
          <div className="flex flex-col items-center">
            <div className={`w-4 h-4 rounded-full border-2 mt-1 ${
              phase.status === 'done' ? 'bg-green-500 border-green-500' :
              phase.status === 'in_progress' ? 'bg-primary border-primary' :
              'bg-background border-muted-foreground'
            }`} />
            {index < phases.length - 1 && (
              <div className="w-0.5 h-12 bg-border mt-1" />
            )}
          </div>
          <div className="flex-1 pb-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{phase.title}</h3>
              <span className="text-xs text-muted-foreground">{statusLabel[phase.status]}</span>
            </div>
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${statusBarColor[phase.status]}`}
                style={{ width: phase.status === 'done' ? '100%' : phase.status === 'in_progress' ? '50%' : '0%' }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Create `web/src/pages/Roadmap.tsx`**

```typescript
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { phasesApi, projectsApi } from '../lib/api'
import { RoadmapTimeline } from '../components/RoadmapTimeline'

export function Roadmap() {
  const { id: projectId } = useParams<{ id: string }>()

  const { data: project } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: !!projectId,
  })

  const { data: phases = [] } = useQuery({
    queryKey: ['phases', projectId],
    queryFn: () => phasesApi.listByProject(projectId!),
    enabled: !!projectId,
  })

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{project?.title} — Roadmap</h1>
      <p className="text-muted-foreground text-sm mb-8">{phases.length} phases</p>
      <RoadmapTimeline phases={phases} />
    </div>
  )
}
```

- [ ] **Step 4: Create `web/src/pages/Notifications.tsx`**

```typescript
import { useParams } from 'react-router-dom'
import { formatDistanceToNow } from 'date-fns'
import { useNotifications } from '../hooks/useNotifications'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function Notifications() {
  const { id: projectId } = useParams<{ id: string }>()
  const { notifications, markRead, markAllRead } = useNotifications(projectId!)

  const items = notifications.data ?? []

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {items.some(n => !n.read) && (
          <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
            Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">No notifications yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map(notification => (
            <div
              key={notification.id}
              className={cn(
                'p-4 rounded-lg border cursor-pointer transition-colors',
                notification.read ? 'bg-background' : 'bg-muted/40 border-primary/30'
              )}
              onClick={() => !notification.read && markRead.mutate(notification.id)}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm">{notification.message}</p>
                {!notification.read && (
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1" />
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 5: Install date-fns**

```bash
cd web && npm install date-fns
```

- [ ] **Step 6: Verify app builds**

```bash
cd web && npm run build
```

Expected: Build succeeds with no TypeScript errors.

- [ ] **Step 7: Commit**

```bash
cd web
git add src/hooks/useNotifications.ts src/components/RoadmapTimeline.tsx src/pages/Roadmap.tsx src/pages/Notifications.tsx
git commit -m "feat(web): add Roadmap and Notifications pages"
```

---

## Task 17: Integration Smoke Test + Final Wiring

**Files:**
- No new files — verify the full flow end-to-end locally

- [ ] **Step 1: Copy `.env` to project root and ensure ANTHROPIC_API_KEY is set**

```bash
cat .env
# Should show: ANTHROPIC_API_KEY=sk-ant-...
```

- [ ] **Step 2: Start all services**

```bash
docker compose up --build
```

Expected: All 3 services start. Look for:
- `orchestrator  | INFO:     Uvicorn running on http://0.0.0.0:8001`
- `api           | API running on http://localhost:3000`
- `web           | VITE ready on http://localhost:5173`

- [ ] **Step 3: Health check orchestrator**

```bash
curl http://localhost:8001/health
```

Expected: `{"status":"ok"}`

- [ ] **Step 4: Health check API**

```bash
curl http://localhost:3000/projects
```

Expected: `[]`

- [ ] **Step 5: Open the dashboard**

Open `http://localhost:5173` in your browser.

Expected: Home page with "No projects yet" and "New Project" button.

- [ ] **Step 6: Create a project via the dashboard**

- Click "New Project"
- Enter a title: "Test App"
- Enter brief: "Build a simple task management app with a React frontend and NestJS backend. Users can create, update, and delete tasks. Tasks have a title, description, and status."
- Click Submit

Expected:
- Project is created and you see the refinement chat
- Within a few seconds, agent either asks a question or the plan appears

- [ ] **Step 7: Verify in database**

```bash
docker compose exec api sh -c "sqlite3 auto-code.sqlite 'SELECT id, title, status FROM project;'"
```

Expected: Your project row with status `refining` or `active`.

- [ ] **Step 8: Run all tests one final time**

```bash
# API tests
cd api && npm run test:e2e

# Orchestrator tests
cd ../orchestrator && pytest tests/ -v

# Web tests
cd ../web && npx vitest run
```

Expected: All tests pass.

- [ ] **Step 9: Final commit**

```bash
git add .
git commit -m "feat: Phase 1 complete — brief intake, refinement agent, planner, dashboard"
```

---

## Summary

Phase 1 delivers:
1. **Monorepo** with Docker Compose — `docker compose up` starts everything
2. **Python orchestrator** — RefinementAgent + PlannerAgent using Claude claude-sonnet-4-6
3. **NestJS API** — Projects, Phases, Tickets, Notifications modules + WebSocket gateway
4. **React dashboard** — Home, New Project (with live chat), Board (kanban), Roadmap, Notifications

The full brief → refinement conversation → plan → board flow is live. Blocked tickets + notifications are wired. Phase 2 adds agent code execution.
