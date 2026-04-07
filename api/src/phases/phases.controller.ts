import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { PhasesService } from './phases.service';
import { PhaseStatus } from './phase.entity';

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
  update(@Param('id') id: string, @Body() dto: Partial<{ title: string; status: PhaseStatus; order: number }>) {
    return this.phasesService.update(id, dto);
  }
}
