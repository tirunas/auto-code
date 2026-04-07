import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsModule } from './projects/projects.module';
import { FeaturesModule } from './features/features.module';
import { PhasesModule } from './phases/phases.module';
import { TicketsModule } from './tickets/tickets.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';
import { AgentRunsModule } from './agent-runs/agent-runs.module';
import { TestResultsModule } from './test-results/test-results.module';
import { CodeDiffsModule } from './code-diffs/code-diffs.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: 'auto-code.sqlite',
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),
    ProjectsModule,
    FeaturesModule,
    PhasesModule,
    TicketsModule,
    NotificationsModule,
    OrchestratorModule,
    AgentRunsModule,
    TestResultsModule,
    CodeDiffsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
