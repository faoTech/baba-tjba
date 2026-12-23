import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ example: 'nova-senha', minLength: 4 })
  @IsString()
  @MinLength(4)
  @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'nova-senha', minLength: 4 })
  @IsString()
  @MinLength(4)
  @MaxLength(72)
  confirmPassword!: string;
}
