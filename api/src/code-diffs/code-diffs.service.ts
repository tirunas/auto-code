import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CodeDiff } from './code-diff.entity';

@Injectable()
export class CodeDiffsService {
  constructor(
    @InjectRepository(CodeDiff)
    private readonly repo: Repository<CodeDiff>,
  ) {}

  create(data: Partial<CodeDiff>): Promise<CodeDiff> {
    return this.repo.save(this.repo.create(data));
  }

  findByAgentRun(agentRunId: string): Promise<CodeDiff[]> {
    return this.repo.find({ where: { agentRunId }, order: { createdAt: 'DESC' } });
  }

  findByTicket(ticketId: string): Promise<CodeDiff[]> {
    return this.repo.find({ where: { ticketId }, order: { createdAt: 'DESC' } });
  }

  findOne(id: string): Promise<CodeDiff | null> {
    return this.repo.findOne({ where: { id } });
  }
}
