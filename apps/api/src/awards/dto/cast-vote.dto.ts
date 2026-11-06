import { AwardCategory } from '@baba-tjba/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUUID } from 'class-validator';

export class CastVoteDto {
  @ApiProperty({ enum: [AwardCategory.BEST_PLAYER, AwardCategory.BEST_CAPTAIN] })
  @IsEnum(AwardCategory)
  category!: AwardCategory;

  @ApiProperty()
  @IsUUID()
  nomineeUserId!: string;
}
