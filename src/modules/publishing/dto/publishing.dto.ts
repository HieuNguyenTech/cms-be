import { Type } from 'class-transformer'
import { IsDate, IsIn, IsMongoId, IsOptional } from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { PublishingStatus, PublishingType } from '../publishing.types'

export class CreatePublishingScheduleDto {
  @IsIn(Object.values(PublishingType)) type: PublishingType
  @IsMongoId() targetId: string
  /** ISO time; must be in the future. */
  @Type(() => Date) @IsDate() runAt: Date
}

export class UpdatePublishingScheduleDto {
  @Type(() => Date) @IsDate() runAt: Date
}

export class PublishingScheduleQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(PublishingType)) type?: PublishingType
  @IsOptional() @IsMongoId() targetId?: string
  @IsOptional() @IsIn(Object.values(PublishingStatus)) status?: PublishingStatus
}
