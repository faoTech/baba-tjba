import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class UpdateFinanceSettingsDto {
  @ApiProperty({ example: 8000 })
  @IsInt()
  @Min(0)
  memberFeeCents!: number;

  @ApiProperty({ example: 1500 })
  @IsInt()
  @Min(0)
  guestFeeCents!: number;
}
