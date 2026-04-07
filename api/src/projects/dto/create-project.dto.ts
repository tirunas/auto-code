import { IsString, IsNotEmpty, IsOptional, MinLength } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @MinLength(10)
  rawBrief: string;

  @IsOptional()
  @IsString()
  workspacePath?: string;
}
