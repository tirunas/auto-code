import { Controller, Post, Body } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { OrchestratorGateway } from './orchestrator.gateway';
import { ProjectsService } from '../projects/projects.service';
import { FeaturesService } from '../features/features.service';
import { PhasesService } from '../phases/phases.service';
import { TicketsService } from '../tickets/tickets.service';
import { NotificationsService } from '../notifications/notifications.service';

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL ?? 'http://localhost:48001';

@Controller('internal')
export class OrchestratorController {
  constructor(
    private readonly gateway: OrchestratorGateway,
    private readonly projectsService: ProjectsService,
    private readonly featuresService: FeaturesService,
    private readonly phasesService: PhasesService,
    private readonly ticketsService: TicketsService,
    private readonly notificationsService: NotificationsService,
    private readonly httpService: HttpService,
  ) {}

  private async triggerNextTicket(projectId: string, featureId: string): Promise<void> {
    const project = await this.projectsService.findOne(projectId);
    if (!project) return;

    let techStack: string[] = [];
    try {
      // Use feature's refined spec first, fallback to project spec
      const feature = await this.featuresService.findOne(featureId);
      const specSrc = feature.refinedSpec ?? project.refinedSpec ?? '{}';
      const spec = JSON.parse(specSrc);
      techStack = spec.tech_stack ?? [];
    } catch { /* ignore */ }

    const ticket = await this.ticketsService.findNextPending(projectId, featureId);

    if (!ticket) {
      // Feature is done — mark it and activate next queued feature
      await this.featuresService.update(featureId, { status: 'done' });
      await this.notificationsService.create({
        projectId,
        message: `Feature complete! All tickets have been coded.`,
      });

      const nextFeature = await this.featuresService.findNextPending(projectId);
      if (nextFeature) {
        await this.featuresService.update(nextFeature.id, { status: 'refining' });
        // Trigger refinement for queued feature
        await firstValueFrom(
          this.httpService.post(`${ORCHESTRATOR_URL}/jobs/refine`, {
            project_id: projectId,
            feature_id: nextFeature.id,
            raw_brief: nextFeature.rawBrief,
          }),
        );
      }
      return;
    }

    await this.ticketsService.updateStatus(ticket.id, 'in_progress');
    try {
      await firstValueFrom(
        this.httpService.post(`${ORCHESTRATOR_URL}/jobs/execute`, {
          project_id: projectId,
          feature_id: featureId,
          ticket: {
            id: ticket.id,
            title: ticket.title,
            description: ticket.description,
            acceptanceCriteria: ticket.acceptanceCriteria,
          },
          project: {
            title: project.title,
            tech_stack: techStack,
            workspace_path: project.workspacePath ?? null,
          },
        }),
      );
    } catch (e) {
      await this.ticketsService.updateStatus(ticket.id, 'blocked');
      console.error('Failed to trigger ticket execution:', e);
    }
  }

  @Post('emit')
  async handleEmit(@Body() body: { event: string; data: Record<string, unknown> }) {
    const { event, data } = body;
    const projectId = data.project_id as string;
    const featureId = data.feature_id as string | undefined;

    if (event === 'refinement:complete') {
      const spec = data.spec as Record<string, unknown>;
      if (featureId) {
        await this.featuresService.update(featureId, {
          refinedSpec: JSON.stringify(spec),
          status: 'planning',
        });
      } else {
        // Legacy: project-level refinement (initial feature creation from NewProject)
        await this.projectsService.update(projectId, {
          refinedSpec: JSON.stringify(spec),
          status: 'planning',
        });
      }
      this.gateway.clearPendingQuestion(projectId);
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
          featureId: featureId ?? undefined,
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

      if (featureId) {
        await this.featuresService.update(featureId, { status: 'active' });
      }

      await this.notificationsService.create({
        projectId,
        message: 'Planning complete! Your project board is ready.',
      });

      // Auto-start execution of the first ticket in this feature
      void this.triggerNextTicket(projectId, featureId!);
    }

    if (event === 'refinement:question') {
      await this.notificationsService.create({
        projectId,
        message: `Agent needs your input: ${data.question}`,
      });
      this.gateway.setPendingQuestion(projectId, data.question as string, (data.turn as number) ?? 0);
    }

    if (event === 'coding:complete') {
      const ticketId = data.ticket_id as string;
      if (ticketId) {
        await this.ticketsService.updateStatus(ticketId, 'done');
      }
      await this.notificationsService.create({
        projectId,
        ticketId: ticketId ?? null,
        message: `Ticket coded: ${data.ticket_title ?? ticketId}`,
      });

      if (featureId) {
        void this.triggerNextTicket(projectId, featureId);
      }
    }

    if (event === 'coding:error') {
      const ticketId = data.ticket_id as string;
      if (ticketId) {
        await this.ticketsService.updateStatus(ticketId, 'blocked');
      }
    }

    // Forward to React clients via WebSocket
    this.gateway.emitToProject(projectId, event, data);

    return { ok: true };
  }
}
