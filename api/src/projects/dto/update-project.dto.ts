import { IsString, IsOptional, IsIn } from 'class-validator';
import type { ProjectStatus } from '../project.entity';

export class UpdateProjectDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  rawBrief?: string;

  @IsString()
  @IsOptional()
  refinedSpec?: string;

  @IsIn(['draft', 'refining', 'planning', 'active', 'done'])
  @IsOptional()
  status?: ProjectStatus;
}
