import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsInt, IsString, IsUrl, Matches, Max, MaxLength, Min } from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { IsLocalized, LocalizedCaptionDto, LocalizedDescriptionDto } from './localized-text.dto'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false }
/** Empty, a path of the website, or a full http(s) link. */
const LINK_PATTERN = /^(|https?:\/\/\S+|\/(?!\/)\S*)$/

const Link = () => applyDecorators(Transform(trim), IsString(), MaxLength(2000), Matches(LINK_PATTERN))

export class LocalizedLinkDto {
  @Link() vi: string
  @Link() en: string
}

export class BannerButtonDto {
  @IsLocalized(LocalizedCaptionDto)
  text: LocalizedCaptionDto

  @IsLocalized(LocalizedLinkDto)
  url: LocalizedLinkDto
}

export class CreateBannerDto {
  @Transform(trim)
  @IsUrl(URL_OPTIONS)
  @MaxLength(2000)
  imageUrl: string

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  label?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  title?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(BannerButtonDto)
  primaryButton?: BannerButtonDto

  @IsOmittable()
  @IsLocalized(BannerButtonDto)
  secondaryButton?: BannerButtonDto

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
  @IsLocalized(LocalizedCaptionDto)
  label?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  title?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(BannerButtonDto)
  primaryButton?: BannerButtonDto

  @IsOmittable()
  @IsLocalized(BannerButtonDto)
  secondaryButton?: BannerButtonDto

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}
