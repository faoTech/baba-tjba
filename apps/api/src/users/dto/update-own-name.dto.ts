import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateOwnNameDto {
  @ApiProperty({ example: 'Ivan Capitão' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}
