import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Phase } from '../phases/phase.entity';

export type TicketStatus = 'pending' | 'in_progress' | 'blocked' | 'done';

@Entity()
export class Ticket {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  phaseId: string;

  @ManyToOne(() => Phase, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'phaseId' })
  phase: Phase;

  @Column()
  title: string;

  @Column('text')
  description: string;

  @Column('text')
  acceptanceCriteria: string;

  @Column({ default: 'pending' })
  status: TicketStatus;

  @Column('text', { nullable: true })
  blockedReason: string | null;

  @Column('text', { nullable: true })
  branch: string | null;

  @Column('text', { nullable: true })
  assignedAgent: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
