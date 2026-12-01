import { Transform } from 'class-transformer'
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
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
