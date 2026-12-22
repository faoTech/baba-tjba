import { GuestFeeStatus } from '@baba-tjba/shared';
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
import { Attendance } from '../../matches/entities/attendance.entity';
import { Guest } from '../../matches/entities/guest.entity';
import { Match } from '../../matches/entities/match.entity';

@Entity('guest_fees')
@Unique(['attendanceId'])
export class GuestFee {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'attendance_id', type: 'uuid' })
  attendanceId!: string;

  @ManyToOne(() => Attendance, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attendance_id' })
  attendance!: Attendance;

  @Index()
  @Column({ name: 'match_id', type: 'uuid' })
  matchId!: string;

  @ManyToOne(() => Match, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: Match;

  @Index()
  @Column({ name: 'guest_id', type: 'uuid' })
  guestId!: string;

  @ManyToOne(() => Guest, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'guest_id' })
  guest!: Guest;

  @Column({
    type: 'enum',
    enum: GuestFeeStatus,
    default: GuestFeeStatus.PENDING,
  })
  status!: GuestFeeStatus;

  @Column({ name: 'amount_cents', type: 'int', nullable: true })
  amountCents!: number | null;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
