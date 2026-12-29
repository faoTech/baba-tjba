import { HeartTeam, PlayerPosition } from '@baba-tjba/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { BirthdayDto, OptionalBirthday } from './birthday.dto';

export class UpdatePlayerProfileDto {
  @ApiPropertyOptional({ nullable: true, maxLength: 40 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(40)
  nickname?: string | null;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 99 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  @Max(99)
  shirtNumber?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: 99 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  @Max(99)
  baviShirtNumber?: number | null;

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

  @OptionalBirthday()
  birthday?: BirthdayDto | null;
}
