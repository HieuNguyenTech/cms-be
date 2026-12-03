import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import {
  DATE_PATTERN,
  LEGAL_DOCUMENT_STATUSES,
  LEGAL_DOCUMENT_TYPES,
  LegalDocumentStatus,
  LegalDocumentType
} from '../legal.types'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class LegalOutlineDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  label?: string

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title: string
}

export class LegalReferenceDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title: string

  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  url: string
}

export class CreateLegalDocumentDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  number?: string

  @IsOmittable()
  @IsIn(LEGAL_DOCUMENT_TYPES)
  type?: LegalDocumentType

  @IsOmittable()
  @IsIn(LEGAL_DOCUMENT_STATUSES)
  status?: LegalDocumentStatus

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  issuer?: string

  /** `YYYY-MM-DD`; `null` clears it. */
  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @Matches(DATE_PATTERN)
  issuedDate?: string | null

  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @Matches(DATE_PATTERN)
  effectiveDate?: string | null

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  scope?: string

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => LegalOutlineDto)
  outline?: LegalOutlineDto[]

  /** An empty string means "none". */
  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  pdfUrl?: string

  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  wordUrl?: string

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(50)
  @IsMongoId({ each: true })
  related?: string[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LegalReferenceDto)
  references?: LegalReferenceDto[]
}

/** Every field is optional when updating; `title` cannot be emptied. */
export class UpdateLegalDocumentDto extends CreateLegalDocumentDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  declare title: string
}
