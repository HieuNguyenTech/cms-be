import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsUrl,
  MaxLength,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { IsLocalized } from './localized-text.dto'
import { LongTextDto, ShortTextDto } from './procedure-page.dto'

export class CouncilExpertDto {
  @IsLocalized(ShortTextDto) name: ShortTextDto
  @IsLocalized(ShortTextDto) field: ShortTextDto
  @IsLocalized(ShortTextDto) organization: ShortTextDto

  /** An empty string means no photo. */
  @ValidateIf((_, value) => value !== '')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false })
  @MaxLength(2000)
  avatarUrl: string
}

export class CouncilStepDto {
  @IsLocalized(ShortTextDto) title: ShortTextDto
  @IsLocalized(LongTextDto) description: LongTextDto
}

/** The whole content of the page: saving replaces all of it. */
export class SaveCouncilPageDto {
  @IsLocalized(LongTextDto) description: LongTextDto
  @IsLocalized(ShortTextDto) expertsEyebrow: ShortTextDto
  @IsLocalized(ShortTextDto) expertsTitle: ShortTextDto

  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => CouncilExpertDto)
  experts: CouncilExpertDto[]

  @IsLocalized(ShortTextDto) processTitle: ShortTextDto

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CouncilStepDto)
  steps: CouncilStepDto[]
}
