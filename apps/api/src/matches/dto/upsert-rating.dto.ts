import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsUUID, Max, Min } from 'class-validator';

export class UpsertRatingDto {
  @ApiProperty()
  @IsUUID()
  attendanceId!: string;

  @ApiProperty({ example: 7.5, minimum: 1, maximum: 10 })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(10)
  rating!: number;
}
