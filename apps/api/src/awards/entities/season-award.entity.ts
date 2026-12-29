import { AwardCategory, AwardSource } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Season } from '../../matches/entities/season.entity';
import { User } from '../../users/entities/user.entity';

@Entity('season_awards')
@Unique(['seasonId', 'category', 'slot', 'userId'])
export class SeasonAward {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'season_id', type: 'uuid' })
  seasonId!: string;

  @ManyToOne(() => Season, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'season_id' })
  season!: Season;

  @Column({ type: 'enum', enum: AwardCategory })
  category!: AwardCategory;

  @Column({ type: 'varchar', length: 8, default: '' })
  slot!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'enum', enum: AwardSource })
  source!: AwardSource;

  @Column({ name: 'votes_count', type: 'int', default: 0 })
  votesCount!: number;

  @Column({ name: 'stats_value', type: 'float', nullable: true })
  statsValue!: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
