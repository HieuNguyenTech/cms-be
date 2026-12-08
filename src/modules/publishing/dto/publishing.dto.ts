import { Type } from 'class-transformer'
import { IsDate, IsIn, IsMongoId, IsOptional, MinDate } from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { PublishingStatus, PublishingType } from '../publishing.types'

const FUTURE_ONLY = 'The time must be in the future'

/** A time after now, read when the request is validated. */
const IsFutureDate = () => MinDate(() => new Date(), { message: FUTURE_ONLY })

export class CreatePublishingScheduleDto {
  @IsIn(Object.values(PublishingType)) type: PublishingType
  @IsMongoId() targetId: string
  /** ISO time; must be in the future. */
  @Type(() => Date) @IsDate() @IsFutureDate() runAt: Date
}

export class UpdatePublishingScheduleDto {
  /** ISO time; must be in the future. */
  @Type(() => Date) @IsDate() @IsFutureDate() runAt: Date
}

export class PublishingScheduleQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(PublishingType)) type?: PublishingType
  @IsOptional() @IsMongoId() targetId?: string
  @IsOptional() @IsIn(Object.values(PublishingStatus)) status?: PublishingStatus
}
