import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsBase64,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Matches,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { ListQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { MAX_ATTACHMENTS } from '../member.limits'
import { ApplicantType, MemberField, MemberStatus } from '../schemas/member.schema'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** A form sends an untouched optional field as an empty string. */
const trimToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value

const isOrganization = (dto: CreateMemberApplicationDto) => dto.applicantType === ApplicantType.Organization

export class MemberAttachmentDto {
  @Transform(trim) @IsString() @Length(1, 255) filename: string

  /** Base64-encoded content of a PDF file. */
  @IsNotEmpty() @IsBase64() data: string
}

export class CreateMemberApplicationDto {
  @IsIn(Object.values(ApplicantType)) applicantType: ApplicantType

  @Transform(trim) @IsString() @Length(1, 200) name: string

  /** Required for organisations, ignored for individuals. */
  @ValidateIf(isOrganization)
  @Transform(trim)
  @IsString()
  @Length(1, 20)
  taxCode?: string

  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(150) position?: string
  @Transform(trim) @IsEmail() @MaxLength(254) email: string
  @Transform(trim) @IsString() @Length(1, 30) phone: string
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(100) province?: string
  @Transform(trimToUndefined) @IsOptional() @IsIn(Object.values(MemberField)) field?: MemberField
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(5000) introduction?: string

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ATTACHMENTS)
  @ValidateNested({ each: true })
  @Type(() => MemberAttachmentDto)
  attachments: MemberAttachmentDto[]

  /** The applicant agrees to the charter of the association. */
  @Equals(true) agreeToCharter: boolean
}

/** A member the office adds itself: no application, files or consent. */
export class CreateMemberDto {
  @IsIn(Object.values(ApplicantType)) applicantType: ApplicantType

  @Transform(trim) @IsString() @Length(1, 200) name: string

  /** Ignored for individuals. */
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(20) taxCode?: string

  @Transform(trim) @IsEmail() @MaxLength(254) email: string
  @Transform(trim) @IsString() @Length(1, 30) phone: string
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(100) province?: string
  @Transform(trimToUndefined) @IsOptional() @IsIn(Object.values(MemberField)) field?: MemberField
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(5000) introduction?: string
  @IsOptional() @IsInt() @Min(1900) @Max(2100) joinedYear?: number
}

export class UpdateMemberDto {
  @IsOmittable() @IsIn(Object.values(MemberStatus)) status?: MemberStatus
  /** Mailed to the applicant. Read only when the status changes to `rejected`. */
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(2000) rejectionReason?: string
  @IsOmittable() @Transform(trim) @IsString() @Length(1, 200) name?: string
  @IsOmittable() @Transform(trimToUndefined) @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug?: string
  /** Changing this also changes the login email for a member-owned account. */
  @IsOmittable() @Transform(trim) @IsEmail() @MaxLength(254) email?: string
  @IsOmittable() @Transform(trim) @IsString() @Length(1, 30) phone?: string
  /** An empty text erases what was saved. */
  @Transform(trim) @IsOptional() @IsString() @MaxLength(20) taxCode?: string
  @Transform(trim) @IsOptional() @IsString() @MaxLength(100) province?: string
  @Transform(trim) @IsOptional() @IsString() @MaxLength(5000) introduction?: string
  /** `null` for none. */
  @IsOptional() @IsIn(Object.values(MemberField)) field?: MemberField | null
  @Transform(trim) @IsOptional() @IsString() @MaxLength(2000) note?: string
  /** The names of the branches of the member. An empty list takes them out of all. */
  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(150, { each: true })
  branches?: string[]
  /** `null` goes back to the year of the approval. */
  @IsOptional() @IsInt() @Min(1900) @Max(2100) joinedYear?: number | null
}

export class MemberQueryDto extends ListQueryDto {
  /** One status, or several separated by commas. */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',') : value))
  @IsOptional()
  @IsArray()
  @IsIn(Object.values(MemberStatus), { each: true })
  status?: MemberStatus[]

  @IsOptional() @IsIn(Object.values(ApplicantType)) applicantType?: ApplicantType
}

export class MemberDirectoryQueryDto extends ListQueryDto {
  /** The exact name of a branch. */
  @Transform(trimToUndefined) @IsOptional() @IsString() @MaxLength(150) branch?: string
}

/** Members added together from a spreadsheet, like `CreateMemberDto` each. */
export class ImportMembersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CreateMemberDto)
  members: CreateMemberDto[]

  /** Mails each new account its password. Without it, the office sends them later. Default: true. */
  @IsOptional() @IsBoolean() sendInvitation?: boolean
}

export class MemberExportQueryDto {
  /** One status, or several separated by commas. */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',') : value))
  @IsOptional()
  @IsArray()
  @IsIn(Object.values(MemberStatus), { each: true })
  status?: MemberStatus[]
}
