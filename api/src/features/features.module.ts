import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { Feature } from './feature.entity';
import { FeaturesService } from './features.service';
import { FeaturesController } from './features.controller';
import { TicketsModule } from '../tickets/tickets.module';
import { PhasesModule } from '../phases/phases.module';
import { ProjectsModule } from '../projects/projects.module';

@Module({
  imports: [TypeOrmModule.forFeature([Feature]), HttpModule, TicketsModule, PhasesModule, forwardRef(() => ProjectsModule)],
  providers: [FeaturesService],
  controllers: [FeaturesController],
  exports: [FeaturesService],
})
export class FeaturesModule {}
