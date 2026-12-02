import { Transform } from 'class-transformer'
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { ContactStatus } from '../schemas/contact.schema'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

export class CreateContactDto {
  @Transform(trim) @IsString() @Length(1, 150) name: string
  @Transform(trim) @IsEmail() @MaxLength(254) email: string
  @Transform(trim) @IsOptional() @IsString() @MaxLength(30) phone?: string
  @Transform(trim) @IsOptional() @IsString() @MaxLength(200) company?: string
  @Transform(trim) @IsString() @Length(1, 100) subject: string
  @Transform(trim) @IsString() @Length(1, 5000) message: string
}

export class UpdateContactDto {
  @IsOmittable() @IsIn(Object.values(ContactStatus)) status?: ContactStatus
  @Transform(trim) @IsOptional() @IsString() @MaxLength(2000) note?: string
}

export class ReplyContactDto {
  /** One line: it becomes a mail header. */
  @Transform(trim) @IsString() @Length(1, 200) @Matches(/^[^\r\n]*$/) subject: string
  @Transform(trim) @IsString() @Length(1, 10_000) message: string
  /** The status of the request once the mail is sent. Omit to keep the current one. */
  @IsOmittable() @IsIn(Object.values(ContactStatus)) status?: ContactStatus
}

export class ContactQueryDto extends ListQueryDto {
  @IsOptional() @IsIn(Object.values(ContactStatus)) status?: ContactStatus
}
