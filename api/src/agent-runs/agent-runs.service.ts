import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentRun } from './agent-run.entity';

@Injectable()
export class AgentRunsService {
  constructor(
    @InjectRepository(AgentRun)
    private readonly repo: Repository<AgentRun>,
  ) {}

  create(data: Partial<AgentRun>): Promise<AgentRun> {
    return this.repo.save(this.repo.create(data));
  }

  findByProject(projectId: string): Promise<AgentRun[]> {
    return this.repo.find({ where: { projectId }, order: { createdAt: 'DESC' } });
  }

  findByTicket(ticketId: string): Promise<AgentRun[]> {
    return this.repo.find({ where: { ticketId }, order: { createdAt: 'DESC' } });
  }

  findOne(id: string): Promise<AgentRun | null> {
    return this.repo.findOne({ where: { id } });
  }

  update(id: string, data: Partial<AgentRun>): Promise<AgentRun> {
    return this.repo.save({ ...data, id });
  }
}
