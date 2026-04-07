import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket } from './ticket.entity';
import { Phase } from '../phases/phase.entity';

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

  async updateStatus(id: string, status: Ticket['status']): Promise<Ticket> {
    const ticket = await this.findOne(id);
    ticket.status = status;
    return this.repo.save(ticket);
  }

  async findNextPending(projectId: string, featureId?: string): Promise<Ticket | null> {
    const qb = this.repo
      .createQueryBuilder('ticket')
      .innerJoin(Phase, 'phase', 'phase.id = ticket.phaseId')
      .where('phase.projectId = :projectId', { projectId })
      .andWhere('ticket.status = :status', { status: 'pending' })
      .orderBy('phase.order', 'ASC')
      .addOrderBy('ticket.createdAt', 'ASC');

    if (featureId) {
      qb.andWhere('phase.featureId = :featureId', { featureId });
    }

    return (await qb.getOne()) ?? null;
  }
}
