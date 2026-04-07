import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket } from './ticket.entity';

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(Ticket)
    private readonly repo: Repository<Ticket>,
  ) {}

  create(dto: { phaseId: string; title: string; description: string; acceptanceCriteria: string }): Promise<Ticket> {
    const ticket = this.repo.create(dto);
    return this.repo.save(ticket);
  }

  findByPhase(phaseId: string): Promise<Ticket[]> {
    return this.repo.find({ where: { phaseId }, order: { createdAt: 'ASC' } });
  }

  async findOne(id: string): Promise<Ticket> {
    const ticket = await this.repo.findOne({ where: { id } });
    if (!ticket) throw new NotFoundException(`Ticket ${id} not found`);
    return ticket;
  }

  async block(id: string, blockedReason: string): Promise<Ticket> {
    const ticket = await this.findOne(id);
    ticket.status = 'blocked';
    ticket.blockedReason = blockedReason;
    return this.repo.save(ticket);
  }

  async unblock(id: string, _answer: string): Promise<Ticket> {
    const ticket = await this.findOne(id);
    ticket.status = 'in_progress';
    ticket.blockedReason = null;
    return this.repo.save(ticket);
  }

  createMany(tickets: { phaseId: string; title: string; description: string; acceptanceCriteria: string }[]): Promise<Ticket[]> {
    const entities = this.repo.create(tickets);
    return this.repo.save(entities);
  }
}
