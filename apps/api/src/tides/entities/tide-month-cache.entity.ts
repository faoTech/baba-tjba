import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { TideMonth } from '../tides.service';

@Entity('tide_month_cache')
@Unique(['harborId', 'year', 'month'])
export class TideMonthCache {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'harbor_id', length: 16 })
  harborId!: string;

  @Column({ type: 'int' })
  year!: number;

  @Column({ type: 'int' })
  month!: number;

  @Column({ type: 'jsonb' })
  payload!: TideMonth;

  @Column({ name: 'fetched_at', type: 'timestamptz' })
  fetchedAt!: Date;
}
