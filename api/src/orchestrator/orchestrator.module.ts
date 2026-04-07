import { Module } from '@nestjs/common';
import { OrchestratorGateway } from './orchestrator.gateway';

@Module({
  providers: [OrchestratorGateway],
  exports: [OrchestratorGateway],
})
export class OrchestratorModule {}
