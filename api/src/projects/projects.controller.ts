import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly httpService: HttpService,
  ) {}

  @Post()
  async create(@Body() dto: CreateProjectDto) {
    const project = await this.projectsService.create(dto);
    // Trigger orchestrator asynchronously — fire and forget
    const orchestratorUrl = process.env.ORCHESTRATOR_URL || 'http://localhost:8001';
    firstValueFrom(
      this.httpService.post(`${orchestratorUrl}/jobs/refine`, {
        project_id: project.id,
        raw_brief: project.rawBrief,
      })
    ).catch(() => {
      // Silently ignore orchestrator connection errors in tests
    });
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
