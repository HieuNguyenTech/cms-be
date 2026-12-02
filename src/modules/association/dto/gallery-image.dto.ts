import { Transform } from 'class-transformer'
import { IsInt, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class CreateGalleryImageDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  title?: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string

  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  imageUrl: string

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}

export class UpdateGalleryImageDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  title?: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string

  @IsOmittable()
  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  imageUrl?: string

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}
