import { Transform } from 'class-transformer'
import { IsIn, IsInt, IsNotEmpty, Matches, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator'
import { VIDEO_TYPES, VideoType } from '../video.types'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const DURATION = /^(\d{1,2}(:[0-5]\d){1,2})?$/
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }

export class CreateVideoDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string

  @IsOmittable()
  @IsIn(VIDEO_TYPES)
  type?: VideoType

  /** `12:40` or `1:02:03`; an empty string clears it. */
  @IsOmittable()
  @Transform(trim)
  @Matches(DURATION)
  duration?: string

  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  videoUrl: string

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}

export class UpdateVideoDto {
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string

  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string

  @IsOmittable()
  @IsIn(VIDEO_TYPES)
  type?: VideoType

  /** `12:40` or `1:02:03`; an empty string clears it. */
  @IsOmittable()
  @Transform(trim)
  @Matches(DURATION)
  duration?: string

  @IsOmittable()
  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  videoUrl?: string

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}
