import { HeartTeam, PlayerPosition } from '@baba-tjba/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  ValidateIf,
} from 'class-validator';

export class UpdatePlayerProfileDto {
  @ApiPropertyOptional({
    enum: PlayerPosition,
    isArray: true,
    maxItems: 3,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsEnum(PlayerPosition, { each: true })
  positions?: PlayerPosition[];

  @ApiPropertyOptional({ enum: HeartTeam, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsEnum(HeartTeam)
  heartTeam?: HeartTeam | null;
}
