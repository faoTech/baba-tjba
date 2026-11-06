import { HeartTeam } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Match } from '../../matches/entities/match.entity';
import { Season } from '../../matches/entities/season.entity';

@Entity('bavi_editions')
@Unique(['matchId'])
export class BaviEdition {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'season_id', type: 'uuid' })
  seasonId!: string;

  @ManyToOne(() => Season, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'season_id' })
  season!: Season;

  @Column({ name: 'match_id', type: 'uuid' })
  matchId!: string;

  @OneToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: Match;

  @Column({ name: 'bahia_score', type: 'int', default: 0 })
  bahiaScore!: number;

  @Column({ name: 'vitoria_score', type: 'int', default: 0 })
  vitoriaScore!: number;

  @Column({
    name: 'winner',
    type: 'enum',
    enum: HeartTeam,
    nullable: true,
  })
  winner!: HeartTeam | null;

  @Column({ name: 'edition_number', type: 'int', default: 1 })
  editionNumber!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
