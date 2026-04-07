import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { FeaturesService } from '../features/features.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://localhost:48001';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly featuresService: FeaturesService,
    private readonly httpService: HttpService,
  ) {}

  @Post()
  async create(@Body() dto: CreateProjectDto) {
    const project = await this.projectsService.create(dto);
    await this.projectsService.update(project.id, { status: 'refining' });

    // Create the Initial Feature
    const feature = await this.featuresService.create({
      projectId: project.id,
      name: 'Initial Feature',
      rawBrief: dto.rawBrief,
    });
    await this.featuresService.update(feature.id, { status: 'refining' });

    // Trigger refinement scoped to the feature
    firstValueFrom(
      this.httpService.post(`${ORCHESTRATOR_URL}/jobs/refine`, {
        project_id: project.id,
        feature_id: feature.id,
        raw_brief: dto.rawBrief,
        workspace_path: dto.workspacePath ?? null,
      })
    ).catch(() => {});

    return project;
  }

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }
}
