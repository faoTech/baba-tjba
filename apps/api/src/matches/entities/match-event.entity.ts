import { MatchEventType, TeamColor } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Attendance } from './attendance.entity';
import { Match } from './match.entity';

@Entity('match_events')
export class MatchEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'match_id', type: 'uuid' })
  matchId!: string;

  @ManyToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: Match;

  @Column({ type: 'enum', enum: MatchEventType })
  type!: MatchEventType;

  @Column({ name: 'attendance_id', type: 'uuid' })
  attendanceId!: string;

  @ManyToOne(() => Attendance, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attendance_id' })
  attendance!: Attendance;

  /** Assist provider for GOAL events (optional). */
  @Column({ name: 'related_attendance_id', type: 'uuid', nullable: true })
  relatedAttendanceId!: string | null;

  @ManyToOne(() => Attendance, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'related_attendance_id' })
  relatedAttendance!: Attendance | null;

  @Column({ type: 'enum', enum: TeamColor })
  team!: TeamColor;

  @Column({ type: 'int', nullable: true })
  minute!: number | null;

  @Column({ name: 'created_by_id', type: 'uuid' })
  createdById!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_id' })
  createdBy!: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
