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
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { PUBLICATION_KINDS, PublicationKind } from '../publication.types'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class PublicationStatDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  value: string

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  label: string
}

export class PublicationChapterDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title: string

  @IsInt()
  @Min(1)
  @Max(100000)
  page: number
}

export class PublicationExcerptDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  label?: string

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  text: string
}

class PublicationFieldsDto {
  @IsIn(PUBLICATION_KINDS)
  kind: PublicationKind

  /** `null` clears it. */
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1000)
  @Max(3000)
  year?: number | null

  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsInt()
  @Min(1)
  @Max(100000)
  pageCount?: number | null

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(10000)
  about?: string

  /** An empty string means "none". */
  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  coverUrl?: string

  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  pdfUrl?: string

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => PublicationStatDto)
  stats?: PublicationStatDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PublicationChapterDto)
  chapters?: PublicationChapterDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => PublicationExcerptDto)
  excerpts?: PublicationExcerptDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(12)
  @IsMongoId({ each: true })
  related?: string[]

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}

export class CreatePublicationDto extends PublicationFieldsDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title: string
}

export class UpdatePublicationDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title?: string

  @IsOmittable()
  @IsIn(PUBLICATION_KINDS)
  kind?: PublicationKind

  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1000)
  @Max(3000)
  year?: number | null

  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  @Max(100000)
  pageCount?: number | null

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(10000)
  about?: string

  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  coverUrl?: string

  @IsOmittable()
  @Transform(trim)
  @ValidateIf((_, value) => value !== '')
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  pdfUrl?: string

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => PublicationStatDto)
  stats?: PublicationStatDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => PublicationChapterDto)
  chapters?: PublicationChapterDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => PublicationExcerptDto)
  excerpts?: PublicationExcerptDto[]

  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(12)
  @IsMongoId({ each: true })
  related?: string[]

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}
