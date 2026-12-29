import { VotingStatus } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Season } from '../../matches/entities/season.entity';
import { AwardVote } from './award-vote.entity';

@Entity('voting_sessions')
export class VotingSession {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'season_id', type: 'uuid' })
  seasonId!: string;

  @ManyToOne(() => Season, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'season_id' })
  season!: Season;

  @Column({ type: 'enum', enum: VotingStatus, default: VotingStatus.DRAFT })
  status!: VotingStatus;

  @Column({ length: 160, default: 'Melhores do Ano' })
  title!: string;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @OneToMany(() => AwardVote, (vote) => vote.session)
  votes!: AwardVote[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
