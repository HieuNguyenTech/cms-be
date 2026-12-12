import { Transform } from 'class-transformer'
import { IsIn, IsInt, IsNotEmpty, IsString, IsUrl, Max, MaxLength, Min, ValidateIf } from 'class-validator'
import { LOGO_KINDS, LogoKind } from '../schemas/logo.schema'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class CreateLogoDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string

  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  imageUrl: string

  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  linkUrl?: string | null

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number

  @IsOmittable()
  @IsIn(LOGO_KINDS)
  kind?: LogoKind
}

export class UpdateLogoDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string

  @IsOmittable()
  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  imageUrl?: string

  @IsOmittable()
  @ValidateIf((_, value) => value !== null)
  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  linkUrl?: string | null

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number

  @IsOmittable()
  @IsIn(LOGO_KINDS)
  kind?: LogoKind
}
