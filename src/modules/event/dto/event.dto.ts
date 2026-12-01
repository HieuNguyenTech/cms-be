import { applyDecorators } from '@nestjs/common'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsMongoId,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import {
  IsLocalized,
  LocalizedCaptionDto,
  LocalizedContentDto,
  LocalizedDescriptionDto,
  LocalizedNameDto,
  LocalizedSlugDto
} from '../../association/dto/localized-text.dto'
import { EventStatus } from '../schemas/event.schema'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** An instant. The time zone is required, so that it never depends on the server. */
const Instant = () =>
  applyDecorators(
    IsISO8601({ strict: true }),
    Matches(/T.+(Z|[+-]\d{2}:\d{2})$/, { message: '$property must include a time and a time zone' })
  )

/** May be omitted. An empty string removes the image. */
const ImageUrl = () =>
  applyDecorators(
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false }),
    MaxLength(2000)
  )

/** May be omitted. An empty string removes the deadline. */
const Deadline = () =>
  applyDecorators(
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsISO8601({ strict: true }),
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be a date as YYYY-MM-DD' })
  )

/** May be omitted. A list of nested objects, validated against `type`. */
const ListOf = (type: new () => object, max: number) =>
  applyDecorators(
    IsOmittable(),
    IsArray(),
    ArrayMaxSize(max),
    IsObject({ each: true }),
    ValidateNested({ each: true }),
    Type(() => type)
  )

export class AgendaItemDto {
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'time must be HH:mm' })
  time: string

  @IsLocalized(LocalizedNameDto)
  title: LocalizedNameDto
}

export class SpeakerDto {
  /** An approved member. */
  @IsMongoId()
  memberId: string

  /** Omitted: the name of the individual, or of the representative of the organisation. */
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  name?: string

  /** Omitted: the name of the organisation; empty for an individual. */
  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  organization?: LocalizedCaptionDto
}

/** The fields that may always be omitted. */
class EventDetailsDto {
  @IsOmittable()
  @IsIn(Object.values(EventStatus))
  status?: EventStatus

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(LocalizedContentDto)
  content?: LocalizedContentDto

  @ImageUrl()
  coverImageUrl?: string

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  venue?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  city?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  organizer?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  fee?: LocalizedCaptionDto

  @ListOf(AgendaItemDto, 50)
  agenda?: AgendaItemDto[]

  @ListOf(SpeakerDto, 50)
  speakers?: SpeakerDto[]

  @IsOmittable()
  @IsBoolean()
  registrationEnabled?: boolean

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  registrationNote?: LocalizedDescriptionDto

  @Deadline()
  registrationDeadline?: string

  /** `null` removes the limit. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  capacity?: number | null
}

export class CreateEventDto extends EventDetailsDto {
  @IsMongoId()
  categoryId: string

  @IsLocalized(LocalizedNameDto)
  title: LocalizedNameDto

  @IsLocalized(LocalizedSlugDto)
  slug: LocalizedSlugDto

  @Instant()
  startAt: string

  @Instant()
  endAt: string
}

/** A localized field or a list is replaced as a whole. */
export class UpdateEventDto extends EventDetailsDto {
  @IsOmittable()
  @IsMongoId()
  categoryId?: string

  @IsOmittable()
  @IsLocalized(LocalizedNameDto)
  title?: LocalizedNameDto

  @IsOmittable()
  @IsLocalized(LocalizedSlugDto)
  slug?: LocalizedSlugDto

  @IsOmittable()
  @Instant()
  startAt?: string

  @IsOmittable()
  @Instant()
  endAt?: string
}

/** `from` and `to` select the events that take place, at least in part, between them. */
export class EventQueryDto extends ListQueryDto {
  @IsOptional()
  @IsMongoId()
  categoryId?: string

  @IsOptional()
  @Instant()
  from?: string

  @IsOptional()
  @Instant()
  to?: string
}

/** For managers, who also see drafts. */
export class ManageEventQueryDto extends EventQueryDto {
  @IsOptional()
  @IsIn(Object.values(EventStatus))
  status?: EventStatus
}

export class CalendarQueryDto {
  @IsOptional()
  @IsIn(['vi', 'en'])
  lang: 'vi' | 'en' = 'vi'
}
