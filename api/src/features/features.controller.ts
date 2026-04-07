import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { FeaturesService } from './features.service';
import { TicketsService } from '../tickets/tickets.service';
import { PhasesService } from '../phases/phases.service';
import { ProjectsService } from '../projects/projects.service';

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL ?? 'http://localhost:48001';

@Controller('features')
export class FeaturesController {
  constructor(
    private readonly featuresService: FeaturesService,
    private readonly ticketsService: TicketsService,
    private readonly phasesService: PhasesService,
    private readonly projectsService: ProjectsService,
    private readonly httpService: HttpService,
  ) {}

  @Get()
  findByProject(@Query('projectId') projectId: string) {
    return this.featuresService.findByProject(projectId);
  }

  @Post()
  async create(
    @Body() dto: { projectId: string; name: string; rawBrief: string; workspacePath?: string },
  ) {
    const feature = await this.featuresService.create(dto);
    await this.featuresService.update(feature.id, { status: 'refining' });

    await firstValueFrom(
      this.httpService.post(`${ORCHESTRATOR_URL}/jobs/refine`, {
        project_id: dto.projectId,
        feature_id: feature.id,
        raw_brief: dto.rawBrief,
        workspace_path: dto.workspacePath ?? null,
      }),
    );

    return feature;
  }

  @Post(':id/start')
  async start(@Param('id') id: string) {
    const feature = await this.featuresService.findOne(id);
    if (feature.status !== 'pending') {
      return { ok: false, error: `Feature is ${feature.status}, cannot start` };
    }

    const project = await this.projectsService.findOne(feature.projectId);
    const nextTicket = await this.ticketsService.findNextPending(feature.projectId, id);
    if (!nextTicket) {
      return { ok: false, error: 'No pending tickets' };
    }

    await this.featuresService.update(id, { status: 'active' });
    await this.ticketsService.updateStatus(nextTicket.id, 'in_progress');

    let tech_stack: string[] = [];
    if (project.refinedSpec) {
      try { tech_stack = JSON.parse(project.refinedSpec).tech_stack ?? []; } catch {}
    }

    await firstValueFrom(
      this.httpService.post(`${ORCHESTRATOR_URL}/jobs/execute`, {
        project_id: feature.projectId,
        feature_id: id,
        ticket: {
          id: nextTicket.id,
          title: nextTicket.title,
          description: nextTicket.description,
          acceptanceCriteria: nextTicket.acceptanceCriteria,
        },
        project: { title: project.title, tech_stack },
      }),
    );

    return { ok: true };
  }

  @Post(':id/stop')
  async stop(@Param('id') id: string) {
    const feature = await this.featuresService.findOne(id);
    if (feature.status !== 'active') {
      return { ok: false, error: `Feature is ${feature.status}, not active` };
    }
    await this.featuresService.update(id, { status: 'pending' });
    return { ok: true };
  }
}
