import { AwardCategory } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { VotingSession } from './voting-session.entity';

@Entity('award_votes')
@Unique(['sessionId', 'voterId', 'category', 'slot'])
export class AwardVote {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId!: string;

  @ManyToOne(() => VotingSession, (session) => session.votes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'session_id' })
  session!: VotingSession;

  @Column({ name: 'voter_id', type: 'uuid' })
  voterId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'voter_id' })
  voter!: User;

  @Column({ type: 'enum', enum: AwardCategory })
  category!: AwardCategory;

  @Column({ type: 'varchar', length: 8, default: '' })
  slot!: string;

  @Column({ name: 'nominee_user_id', type: 'uuid' })
  nomineeUserId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'nominee_user_id' })
  nominee!: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
