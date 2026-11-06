import { MatchStatus, MatchType, TeamColor } from '@baba-tjba/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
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

export class UpdateMatchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @ApiPropertyOptional({ enum: MatchType })
  @IsOptional()
  @IsEnum(MatchType)
  type?: MatchType;

  @ApiPropertyOptional({ enum: MatchStatus })
  @IsOptional()
  @IsEnum(MatchStatus)
  status?: MatchStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(240)
  durationMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(11)
  playersPerSide?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(16)
  tactic?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  blueCaptainId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  yellowCaptainId?: string | null;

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
  notes?: string | null;
}
