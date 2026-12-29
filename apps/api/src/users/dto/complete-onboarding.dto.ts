import { HeartTeam, PlayerPosition } from '@baba-tjba/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { BirthdayDto, OptionalBirthday } from './birthday.dto';

export class CompleteOnboardingDto {
  @ApiProperty({ example: 'Ivan Capitão' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'Ivanzinho' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  nickname!: string;

  @ApiProperty({ enum: PlayerPosition, isArray: true })
  @IsArray()
  @ArrayMaxSize(3)
  @IsEnum(PlayerPosition, { each: true })
  positions!: PlayerPosition[];

  @ApiProperty({ enum: HeartTeam })
  @IsEnum(HeartTeam)
  heartTeam!: HeartTeam;

  @OptionalBirthday()
  birthday?: BirthdayDto | null;
}
