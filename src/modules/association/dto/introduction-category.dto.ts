import { applyDecorators } from '@nestjs/common'
import { IsInt, IsUrl, Max, MaxLength, Min, ValidateIf } from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import {
  IsLocalized,
  LocalizedCaptionDto,
  LocalizedContentDto,
  LocalizedDescriptionDto,
  LocalizedNameDto,
  LocalizedSlugDto
} from './localized-text.dto'

/** May be omitted. An empty string removes the image. */
const CoverImageUrl = () =>
  applyDecorators(
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false }),
    MaxLength(2000)
  )

export class CreateIntroductionCategoryDto {
  @IsLocalized(LocalizedNameDto)
  name: LocalizedNameDto

  @IsLocalized(LocalizedSlugDto)
  slug: LocalizedSlugDto

  @IsOmittable()
  @IsLocalized(LocalizedContentDto)
  content?: LocalizedContentDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @CoverImageUrl()
  coverImageUrl?: string

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  coverCaption?: LocalizedCaptionDto

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}

/** A localized field is replaced as a whole, so it must be sent with every language. */
export class UpdateIntroductionCategoryDto {
  @IsOmittable()
  @IsLocalized(LocalizedNameDto)
  name?: LocalizedNameDto

  @IsOmittable()
  @IsLocalized(LocalizedSlugDto)
  slug?: LocalizedSlugDto

  @IsOmittable()
  @IsLocalized(LocalizedContentDto)
  content?: LocalizedContentDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @CoverImageUrl()
  coverImageUrl?: string

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  coverCaption?: LocalizedCaptionDto

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}
