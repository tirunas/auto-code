import { DataSource } from 'typeorm';
import { Project } from './projects/project.entity';
import { Feature } from './features/feature.entity';
import { Phase } from './phases/phase.entity';
import { Ticket } from './tickets/ticket.entity';
import { Notification } from './notifications/notification.entity';
import { AgentRun } from './agent-runs/agent-run.entity';
import { TestResult } from './test-results/test-result.entity';
import { CodeDiff } from './code-diffs/code-diff.entity';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [Project, Feature, Phase, Ticket, Notification, AgentRun, TestResult, CodeDiff],
  migrations: ['src/migrations/*.ts'],
  migrationsTableName: 'typeorm_migrations',
});
