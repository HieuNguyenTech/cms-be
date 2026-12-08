import { Transform } from 'class-transformer'
import {
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min
} from 'class-validator'
import { ListQueryDto, MAX_SEARCH_LENGTH, toSearchText } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { MAX_ATTENDEES } from '../event.rules'
import { RegistrationStatus } from '../schemas/event-registration.schema'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const normalizeEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value

export class CreateEventRegistrationDto {
  @Transform(trim) @IsString() @Length(1, 150) name: string
  @Transform(trim) @IsString() @Length(1, 200) organization: string
  @Transform(normalizeEmail) @IsEmail() @MaxLength(254) email: string
  @IsOmittable() @IsInt() @Min(1) @Max(MAX_ATTENDEES) attendees?: number
}

export class UpdateEventRegistrationDto {
  @IsIn(Object.values(RegistrationStatus))
  status: RegistrationStatus
}

export class EventRegistrationQueryDto extends ListQueryDto {
  @IsOptional()
  @IsIn(Object.values(RegistrationStatus))
  status?: RegistrationStatus
}

/** Every registration, optionally of one event. */
export class AllRegistrationsQueryDto extends EventRegistrationQueryDto {
  @IsOptional()
  @IsMongoId()
  eventId?: string
}

/** The same filters as the list, unpaged, for a spreadsheet. */
export class RegistrationExportQueryDto {
  @IsOptional()
  @IsMongoId()
  eventId?: string

  @IsOptional()
  @IsIn(Object.values(RegistrationStatus))
  status?: RegistrationStatus

  @IsOptional()
  @Transform(toSearchText)
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH)
  search?: string
}
