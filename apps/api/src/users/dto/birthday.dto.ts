import { isValidBirthday } from '@baba-tjba/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
  ValidateBy,
  ValidateNested,
} from 'class-validator';

export class BirthdayDto {
  @ApiProperty({ minimum: 1, maximum: 31, example: 15 })
  @IsInt()
  @Min(1)
  @Max(31)
  @ValidateBy({
    name: 'isValidBirthday',
    validator: {
      validate: (day: number, args) =>
        isValidBirthday(day, (args?.object as BirthdayDto).month),
      defaultMessage: () => 'Data de aniversário inválida',
    },
  })
  day!: number;

  @ApiProperty({ minimum: 1, maximum: 12, example: 8 })
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;
}

export function OptionalBirthday() {
  return applyDecorators(
    ApiPropertyOptional({ type: BirthdayDto, nullable: true }),
    IsOptional(),
    IsObject(),
    ValidateNested(),
    Type(() => BirthdayDto),
  );
}
