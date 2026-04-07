import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { TicketsService } from './tickets.service';

@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly httpService: HttpService,
  ) {}

  @Post()
  create(@Body() dto: { phaseId: string; title: string; description: string; acceptanceCriteria: string }) {
    return this.ticketsService.create(dto);
  }

  @Get()
  findByPhase(@Query('phaseId') phaseId: string) {
    return this.ticketsService.findByPhase(phaseId);
  }

  @Patch(':id/block')
  block(@Param('id') id: string, @Body() dto: { blockedReason: string }) {
    return this.ticketsService.block(id, dto.blockedReason);
  }

  @Patch(':id/unblock')
  unblock(@Param('id') id: string, @Body() dto: { answer: string }) {
    return this.ticketsService.unblock(id, dto.answer);
  }

  @Post(':id/execute')
  async execute(
    @Param('id') id: string,
    @Body() dto: { projectId: string; project: { title: string; tech_stack: string[] } },
  ) {
    const ticket = await this.ticketsService.findOne(id);
    await this.ticketsService.updateStatus(id, 'in_progress');

    const orchestratorUrl = process.env.ORCHESTRATOR_URL || 'http://localhost:48001';
    await firstValueFrom(
      this.httpService.post(`${orchestratorUrl}/jobs/execute`, {
        project_id: dto.projectId,
        ticket: {
          id: ticket.id,
          title: ticket.title,
          description: ticket.description,
          acceptanceCriteria: ticket.acceptanceCriteria,
        },
        project: dto.project,
      }),
    );
    return { ok: true };
  }
}
