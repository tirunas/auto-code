import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { OrchestratorGateway } from './orchestrator.gateway';
import { OrchestratorController } from './orchestrator.controller';
import { ProjectsModule } from '../projects/projects.module';
import { FeaturesModule } from '../features/features.module';
import { PhasesModule } from '../phases/phases.module';
import { TicketsModule } from '../tickets/tickets.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [HttpModule, ProjectsModule, FeaturesModule, PhasesModule, TicketsModule, NotificationsModule],
  providers: [OrchestratorGateway],
  controllers: [OrchestratorController],
  exports: [OrchestratorGateway],
})
export class OrchestratorModule {}
