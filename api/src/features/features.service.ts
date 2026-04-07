import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Feature, FeatureStatus } from './feature.entity';

@Injectable()
export class FeaturesService {
  constructor(
    @InjectRepository(Feature)
    private readonly repo: Repository<Feature>,
  ) {}

  async create(dto: { projectId: string; name: string; rawBrief: string }): Promise<Feature> {
    const count = await this.repo.count({ where: { projectId: dto.projectId } });
    const feature = this.repo.create({ ...dto, order: count, status: 'pending' });
    return this.repo.save(feature);
  }

  findByProject(projectId: string): Promise<Feature[]> {
    return this.repo.find({ where: { projectId }, order: { order: 'ASC' } });
  }

  async findOne(id: string): Promise<Feature> {
    const feature = await this.repo.findOne({ where: { id } });
    if (!feature) throw new NotFoundException(`Feature ${id} not found`);
    return feature;
  }

  async update(id: string, dto: Partial<Feature>): Promise<Feature> {
    const feature = await this.findOne(id);
    Object.assign(feature, dto);
    return this.repo.save(feature);
  }

  async findActiveForProject(projectId: string): Promise<Feature | null> {
    return this.repo.findOne({ where: { projectId, status: 'active' } }) ?? null;
  }

  async findNextPending(projectId: string): Promise<Feature | null> {
    return (
      (await this.repo.findOne({
        where: { projectId, status: 'pending' },
        order: { order: 'ASC' },
      })) ?? null
    );
  }
}
