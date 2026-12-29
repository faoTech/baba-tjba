import { UserRole } from '@baba-tjba/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { BirthdayDto, OptionalBirthday } from './birthday.dto';

export class CreateUserDto {
  @ApiProperty({ example: 'Ivan Capitão' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: '71999990000' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  phone!: string;

  @ApiProperty({ enum: UserRole, example: UserRole.ASSOCIADO })
  @IsEnum(UserRole)
  role!: UserRole;

  @OptionalBirthday()
  birthday?: BirthdayDto | null;
}
