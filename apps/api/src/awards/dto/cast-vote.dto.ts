import { AwardCategory } from '@baba-tjba/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CastVoteDto {
  @ApiProperty({
    enum: [
      AwardCategory.BEST_PLAYER,
      AwardCategory.BEST_CAPTAIN,
      AwardCategory.BEST_XI,
    ],
  })
  @IsEnum(AwardCategory)
  category!: AwardCategory;

  @ApiProperty()
  @IsUUID()
  nomineeUserId!: string;

  @ApiPropertyOptional({ example: 'GK' })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  slot?: string;
}
