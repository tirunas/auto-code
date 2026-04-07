import { Controller, Get, Post, Patch, Param, Body, Query } from '@nestjs/common';
import { TicketsService } from './tickets.service';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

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
}
