import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export type ProjectStatus = 'draft' | 'refining' | 'planning' | 'active' | 'done';

@Entity()
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column('text')
  rawBrief: string;

  @Column('text', { nullable: true })
  refinedSpec: string | null;

  @Column('text', { nullable: true })
  workspacePath: string | null;

  @Column({ default: 'draft' })
  status: ProjectStatus;

  @CreateDateColumn()
  createdAt: Date;
}
