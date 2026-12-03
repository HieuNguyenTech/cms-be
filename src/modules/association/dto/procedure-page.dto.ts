import { applyDecorators } from '@nestjs/common'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsObject,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { IsLocalized } from './localized-text.dto'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)
const Text = (max: number) => applyDecorators(Transform(trim), IsString(), MaxLength(max))
/** A link: a full address, a path of the website (`/vi/...`), or empty for "none". */
const Link = () =>
  applyDecorators(
    Transform(trim),
    IsString(),
    MaxLength(2000),
    ValidateIf((_, value) => value !== ''),
    Matches(/^(https?:\/\/\S+|\/(?!\/)\S*)$/i)
  )

// Every language may be left empty: the website falls back to the other one.
export class ShortTextDto {
  @Text(300) vi: string
  @Text(300) en: string
}
export class LongTextDto {
  @Text(1500) vi: string
  @Text(1500) en: string
}
export class LinkDto {
  @Link() vi: string
  @Link() en: string
}

export class ProcedureInfoCardDto {
  @IsLocalized(ShortTextDto) label: ShortTextDto
  @IsLocalized(LongTextDto) value: LongTextDto
}

export class ProcedureStepDto {
  @IsLocalized(ShortTextDto) title: ShortTextDto
  @IsLocalized(LongTextDto) description: LongTextDto
}

export class ProcedureFileDto {
  @IsLocalized(ShortTextDto) title: ShortTextDto
  @IsLocalized(LongTextDto) description: LongTextDto
  @IsLocalized(LinkDto) url: LinkDto
}

export class ProcedureCalloutDto {
  @IsLocalized(ShortTextDto) title: ShortTextDto
  @IsLocalized(LongTextDto) description: LongTextDto
  @IsLocalized(ShortTextDto) buttonLabel: ShortTextDto
  @IsLocalized(LinkDto) buttonUrl: LinkDto
}

/** The whole content of a page: saving replaces all of it. */
export class SaveProcedurePageDto {
  @IsLocalized(LongTextDto) description: LongTextDto

  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => ProcedureInfoCardDto)
  infoCards: ProcedureInfoCardDto[]

  @IsLocalized(ShortTextDto) stepsTitle: ShortTextDto

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ProcedureStepDto)
  steps: ProcedureStepDto[]

  @IsLocalized(ShortTextDto) filesTitle: ShortTextDto

  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ProcedureFileDto)
  files: ProcedureFileDto[]

  @IsObject()
  @ValidateNested()
  @Type(() => ProcedureCalloutDto)
  callout: ProcedureCalloutDto
}
