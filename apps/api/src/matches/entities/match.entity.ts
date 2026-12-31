import {
  DEFAULT_BANNER_MESSAGE,
  DEFAULT_TACTIC,
  MatchStatus,
  MatchType,
  TeamColor,
} from '@baba-tjba/shared';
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
import { User } from '../../users/entities/user.entity';
import { Attendance } from './attendance.entity';
import { MatchGoalkeeper } from './match-goalkeeper.entity';
import { Season } from './season.entity';

@Entity('matches')
export class Match {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'season_id', type: 'uuid' })
  seasonId!: string;

  @ManyToOne(() => Season, (season) => season.matches, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'season_id' })
  season!: Season;

  @Column({ type: 'enum', enum: MatchType, default: MatchType.REGULAR })
  type!: MatchType;

  @Column({ type: 'enum', enum: MatchStatus, default: MatchStatus.DRAFT })
  status!: MatchStatus;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt!: Date;

  @Column({ name: 'duration_minutes', type: 'int', default: 90 })
  durationMinutes!: number;

  /** Field players per side (usually 10). Goalkeepers counted separately. */
  @Column({ name: 'players_per_side', type: 'int', default: 10 })
  playersPerSide!: number;

  @Column({ length: 16, default: DEFAULT_TACTIC })
  tactic!: string;

  @Column({ name: 'location', length: 120, default: 'Praia de Piatã' })
  location!: string;

  @Column({ name: 'title', type: 'varchar', length: 160, nullable: true })
  title!: string | null;

  @Column({
    name: 'referee_name',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  refereeName!: string | null;

  @Column({ name: 'created_by_id', type: 'uuid' })
  createdById!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by_id' })
  createdBy!: User;

  @Column({ name: 'blue_captain_id', type: 'uuid', nullable: true })
  blueCaptainId!: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'blue_captain_id' })
  blueCaptain!: User | null;

  @Column({ name: 'yellow_captain_id', type: 'uuid', nullable: true })
  yellowCaptainId!: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'yellow_captain_id' })
  yellowCaptain!: User | null;

  @Column({
    name: 'blue_team_color',
    type: 'enum',
    enum: TeamColor,
    default: TeamColor.BLUE,
  })
  blueTeamColor!: TeamColor;

  @Column({
    name: 'yellow_team_color',
    type: 'enum',
    enum: TeamColor,
    default: TeamColor.YELLOW,
  })
  yellowTeamColor!: TeamColor;

  @Column({ name: 'notes', type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'finalized_at', type: 'timestamptz', nullable: true })
  finalizedAt!: Date | null;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;

  @Column({ name: 'motm_notified_at', type: 'timestamptz', nullable: true })
  motmNotifiedAt!: Date | null;

  @Column({
    name: 'banner_message',
    type: 'text',
    default: DEFAULT_BANNER_MESSAGE,
  })
  bannerMessage!: string;

  @Column({
    name: 'first_pick_team',
    type: 'enum',
    enum: TeamColor,
    nullable: true,
  })
  firstPickTeam!: TeamColor | null;

  @Column({
    name: 'coin_toss_winner_team',
    type: 'enum',
    enum: TeamColor,
    nullable: true,
  })
  coinTossWinnerTeam!: TeamColor | null;

  @Column({ name: 'coin_toss_at', type: 'timestamptz', nullable: true })
  coinTossAt!: Date | null;

  @Column({ name: 'blue_tactic', length: 16, default: DEFAULT_TACTIC })
  blueTactic!: string;

  @Column({ name: 'yellow_tactic', length: 16, default: DEFAULT_TACTIC })
  yellowTactic!: string;

  @Column({
    name: 'blue_tactic_confirmed_at',
    type: 'timestamptz',
    nullable: true,
  })
  blueTacticConfirmedAt!: Date | null;

  @Column({
    name: 'yellow_tactic_confirmed_at',
    type: 'timestamptz',
    nullable: true,
  })
  yellowTacticConfirmedAt!: Date | null;

  @Column({
    name: 'blue_lineup_confirmed_at',
    type: 'timestamptz',
    nullable: true,
  })
  blueLineupConfirmedAt!: Date | null;

  @Column({
    name: 'yellow_lineup_confirmed_at',
    type: 'timestamptz',
    nullable: true,
  })
  yellowLineupConfirmedAt!: Date | null;

  @OneToMany(() => Attendance, (attendance) => attendance.match)
  attendances!: Attendance[];

  @OneToMany(() => MatchGoalkeeper, (goalkeeper) => goalkeeper.match)
  goalkeepers!: MatchGoalkeeper[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
