import { IsInt, Max, Min } from 'class-validator'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import { IsLocalized, LocalizedNameDto, LocalizedSlugDto } from '../../association/dto/localized-text.dto'

export class CreateEventCategoryDto {
  @IsLocalized(LocalizedNameDto)
  name: LocalizedNameDto

  @IsLocalized(LocalizedSlugDto)
  slug: LocalizedSlugDto

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}

/** A localized field is replaced as a whole, so it must be sent with every language. */
export class UpdateEventCategoryDto {
  @IsOmittable()
  @IsLocalized(LocalizedNameDto)
  name?: LocalizedNameDto

  @IsOmittable()
  @IsLocalized(LocalizedSlugDto)
  slug?: LocalizedSlugDto

  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number
}
