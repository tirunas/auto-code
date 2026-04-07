import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CodeDiff } from './code-diff.entity';
import { CodeDiffsService } from './code-diffs.service';

@Module({
  imports: [TypeOrmModule.forFeature([CodeDiff])],
  providers: [CodeDiffsService],
  exports: [CodeDiffsService],
})
export class CodeDiffsModule {}
