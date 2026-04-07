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
      const plan = data.plan as {
        phases: Array<{
          title: string;
          order: number;
          tickets: Array<{
            title: string;
            description: string;
            acceptance_criteria: string;
          }>;
        }>;
      };
      for (const phaseData of plan.phases) {
        const phase = await this.phasesService.create({
          projectId,
          title: phaseData.title,
          order: phaseData.order,
        });
        await this.ticketsService.createMany(
          phaseData.tickets.map((t) => ({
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
