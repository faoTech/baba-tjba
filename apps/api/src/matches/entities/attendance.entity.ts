import {
  Check,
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
import { User } from '../../users/entities/user.entity';
import { Guest } from './guest.entity';
import { Match } from './match.entity';

@Entity('attendances')
@Unique(['matchId', 'userId'])
@Unique(['matchId', 'guestId'])
@Check(
  `("user_id" IS NOT NULL AND "guest_id" IS NULL) OR ("user_id" IS NULL AND "guest_id" IS NOT NULL)`,
)
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ name: 'match_id', type: 'uuid' })
  matchId!: string;

  @ManyToOne(() => Match, (match) => match.attendances, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'match_id' })
  match!: Match;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User | null;

  @Column({ name: 'guest_id', type: 'uuid', nullable: true })
  guestId!: string | null;

  @ManyToOne(() => Guest, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'guest_id' })
  guest!: Guest | null;

  /** Arrival order (1 = first). */
  @Column({ name: 'arrival_order', type: 'int' })
  arrivalOrder!: number;

  @Column({ name: 'arrived_at', type: 'timestamptz' })
  arrivedAt!: Date;

  @Column({ default: true })
  eligible!: boolean;

  @Column({ name: 'eligibility_reason', type: 'varchar', length: 255, nullable: true })
  eligibilityReason!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
