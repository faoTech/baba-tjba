import { TeamColor } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Attendance } from './attendance.entity';
import { Match } from './match.entity';

@Entity('match_players')
@Unique(['matchId', 'attendanceId'])
export class MatchPlayer {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'match_id', type: 'uuid' })
  matchId!: string;

  @ManyToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: Match;

  @Column({ name: 'attendance_id', type: 'uuid' })
  attendanceId!: string;

  @ManyToOne(() => Attendance, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attendance_id' })
  attendance!: Attendance;

  @Column({ type: 'enum', enum: TeamColor })
  team!: TeamColor;

  @Column({ name: 'is_starter', default: true })
  isStarter!: boolean;

  /** Tactic slot e.g. ST, GK; null for bench/reserve. */
  @Column({ type: 'varchar', length: 16, nullable: true })
  slot!: string | null;

  @Column({ name: 'pick_order', type: 'int' })
  pickOrder!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
