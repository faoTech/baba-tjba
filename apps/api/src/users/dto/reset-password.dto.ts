import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({ example: '5678', minLength: 4 })
  @IsString()
  @MinLength(4)
  @MaxLength(72)
  password!: string;
}
