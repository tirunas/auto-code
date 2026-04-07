import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgentRun } from './agent-run.entity';
import { AgentRunsService } from './agent-runs.service';

@Module({
  imports: [TypeOrmModule.forFeature([AgentRun])],
  providers: [AgentRunsService],
  exports: [AgentRunsService],
})
export class AgentRunsModule {}
