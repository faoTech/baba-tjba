import { MatchEventType } from '@baba-tjba/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateMatchEventDto {
  @ApiProperty({ enum: MatchEventType })
  @IsEnum(MatchEventType)
  type!: MatchEventType;

  @ApiProperty({ description: 'Autor do evento (na escalação)' })
  @IsUUID()
  attendanceId!: string;

  @ApiPropertyOptional({ description: 'Assistência (só para GOAL)' })
  @IsOptional()
  @IsUUID()
  relatedAttendanceId?: string;

  @ApiPropertyOptional({ example: 23 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(200)
  minute?: number;
}
