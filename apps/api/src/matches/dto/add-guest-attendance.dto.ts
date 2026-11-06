import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class AddGuestAttendanceDto {
  @ApiProperty({ example: 'João Convidado' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ description: 'Associado que levou o convidado' })
  @IsUUID()
  broughtByUserId!: string;
}
