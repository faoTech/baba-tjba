import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddMemberAttendanceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  userId!: string;
}
