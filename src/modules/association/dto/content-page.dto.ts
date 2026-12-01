import { IsUrl, MaxLength, ValidateIf } from 'class-validator'
import {
  IsLocalized,
  LocalizedCaptionDto,
  LocalizedContentDto,
  LocalizedDescriptionDto
} from './localized-text.dto'

/** The whole content of a page: every field is required, as saving replaces all of them. */
export class SaveContentPageDto {
  @IsLocalized(LocalizedDescriptionDto)
  description: LocalizedDescriptionDto

  /** An empty string means no image. */
  @ValidateIf((_, value) => value !== '')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(2000)
  coverImageUrl: string

  @IsLocalized(LocalizedCaptionDto)
  coverCaption: LocalizedCaptionDto

  @IsLocalized(LocalizedContentDto)
  content: LocalizedContentDto
}
