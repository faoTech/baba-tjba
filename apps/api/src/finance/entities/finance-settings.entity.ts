import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('finance_settings')
export class FinanceSettings {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'member_fee_cents', type: 'int', default: 0 })
  memberFeeCents!: number;

  @Column({ name: 'guest_fee_cents', type: 'int', default: 0 })
  guestFeeCents!: number;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
