import { Transform } from 'class-transformer'
import { IsInt, IsUrl, Max, MaxLength, Min } from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class CreateBannerDto {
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

export class UpdateBannerDto {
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
