import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { AgentRun } from '../agent-runs/agent-run.entity';
import { Ticket } from '../tickets/ticket.entity';

@Entity('code_diffs')
export class CodeDiff {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  agentRunId: string;

  @ManyToOne(() => AgentRun, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'agentRunId' })
  agentRun: AgentRun;

  @Index()
  @Column()
  ticketId: string;

  @ManyToOne(() => Ticket, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticketId' })
  ticket: Ticket;

  @Column({ length: 255 })
  branchName: string;

  @Column({ length: 1024 })
  filePath: string;

  @Column('text')
  diffContent: string;

  @Column({ type: 'varchar', nullable: true })
  commitSha: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
