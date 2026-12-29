import { HeartTeam, PlayerPosition } from '@baba-tjba/shared';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('player_profiles')
export class PlayerProfile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'varchar', length: 40, nullable: true })
  nickname!: string | null;

  @Column({ name: 'birthday_day', type: 'smallint', nullable: true })
  birthdayDay!: number | null;

  @Column({ name: 'birthday_month', type: 'smallint', nullable: true })
  birthdayMonth!: number | null;

  @Column({ name: 'shirt_number', type: 'int', nullable: true })
  shirtNumber!: number | null;

  @Column({ name: 'bavi_shirt_number', type: 'int', nullable: true })
  baviShirtNumber!: number | null;

  @Column({ type: 'simple-json', default: [] })
  positions!: PlayerPosition[];

  @Column({
    name: 'heart_team',
    type: 'enum',
    enum: HeartTeam,
    nullable: true,
  })
  heartTeam!: HeartTeam | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
