import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CastMotmVoteDto {
  @ApiProperty()
  @IsUUID()
  attendanceId!: string;
}
