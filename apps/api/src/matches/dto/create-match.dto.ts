import { MatchType, TeamColor } from '@baba-tjba/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateMatchDto {
  @ApiProperty({ example: '2026-10-31T10:00:00.000Z' })
  @IsDateString()
  startsAt!: string;

  @ApiPropertyOptional({ enum: MatchType, default: MatchType.REGULAR })
  @IsOptional()
  @IsEnum(MatchType)
  type?: MatchType;

  @ApiPropertyOptional({ example: 90 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(240)
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(11)
  playersPerSide?: number;

  @ApiPropertyOptional({ example: '4-3-3' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  tactic?: string;

  @ApiPropertyOptional({ example: 'Praia de Piatã' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @ApiPropertyOptional({ example: 'Baba da manhã' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  blueCaptainId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  yellowCaptainId?: string;

  @ApiPropertyOptional({ enum: TeamColor })
  @IsOptional()
  @IsEnum(TeamColor)
  blueTeamColor?: TeamColor;

  @ApiPropertyOptional({ enum: TeamColor })
  @IsOptional()
  @IsEnum(TeamColor)
  yellowTeamColor?: TeamColor;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Ano da season; default = ano de startsAt' })
  @IsOptional()
  @IsInt()
  @Min(2020)
  @Max(2100)
  seasonYear?: number;
}
