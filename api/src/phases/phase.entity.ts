import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { Feature } from '../features/feature.entity';

export type PhaseStatus = 'pending' | 'in_progress' | 'done';

@Entity()
export class Phase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  projectId: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @Column('text', { nullable: true })
  featureId: string | null;

  @ManyToOne(() => Feature, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'featureId' })
  feature: Feature;

  @Column()
  title: string;

  @Column({ type: 'int' })
  order: number;

  @Column({ default: 'pending' })
  status: PhaseStatus;
}
