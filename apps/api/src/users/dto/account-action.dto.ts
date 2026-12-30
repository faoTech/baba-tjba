import { AccountActionType } from '@baba-tjba/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

export class AccountActionDto {
  @ApiProperty({ enum: AccountActionType })
  @IsEnum(AccountActionType)
  action!: AccountActionType;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  justification!: string;
}
