import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Phase } from './phase.entity';

@Injectable()
export class PhasesService {
  constructor(
    @InjectRepository(Phase)
    private readonly repo: Repository<Phase>,
  ) {}

  create(dto: { projectId: string; title: string; order: number; featureId?: string }): Promise<Phase> {
    const phase = this.repo.create(dto);
    return this.repo.save(phase);
  }

  findByProject(projectId: string): Promise<Phase[]> {
    return this.repo.find({ where: { projectId }, order: { order: 'ASC' } });
  }

  findByFeature(featureId: string): Promise<Phase[]> {
    return this.repo.find({ where: { featureId }, order: { order: 'ASC' } });
  }

  async findOne(id: string): Promise<Phase> {
    const phase = await this.repo.findOne({ where: { id } });
    if (!phase) throw new NotFoundException(`Phase ${id} not found`);
    return phase;
  }

  async update(id: string, dto: Partial<Phase>): Promise<Phase> {
    const phase = await this.findOne(id);
    Object.assign(phase, dto);
    return this.repo.save(phase);
  }

  createMany(phases: { projectId: string; title: string; order: number }[]): Promise<Phase[]> {
    const entities = this.repo.create(phases);
    return this.repo.save(entities);
  }
}
