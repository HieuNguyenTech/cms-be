import { applyDecorators } from '@nestjs/common'
import { Transform, Type } from 'class-transformer'
import { IsObject, IsString, Length, Matches, MaxLength, ValidateNested } from 'class-validator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** Lowercase words joined by hyphens, as used in a URL. */
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

const Name = () => applyDecorators(Transform(trim), IsString(), Length(1, 200))
const Slug = () => applyDecorators(IsString(), MaxLength(100), Matches(SLUG_PATTERN))
const Content = () => applyDecorators(IsString(), MaxLength(100000))

// Both may be left empty.
const Description = () => applyDecorators(Transform(trim), IsString(), MaxLength(500))
const Caption = () => applyDecorators(Transform(trim), IsString(), MaxLength(200))

export class LocalizedNameDto {
  @Name() vi: string
  @Name() en: string
}

export class LocalizedSlugDto {
  @Slug() vi: string
  @Slug() en: string
}

export class LocalizedDescriptionDto {
  @Description() vi: string
  @Description() en: string
}

export class LocalizedCaptionDto {
  @Caption() vi: string
  @Caption() en: string
}

/** Stored as sent. A client that renders it as HTML must sanitize it. */
export class LocalizedContentDto {
  @Content() vi: string
  @Content() en: string
}

/** A required nested object, validated against `type`. */
export const IsLocalized = (type: new () => object) =>
  applyDecorators(
    IsObject(),
    ValidateNested(),
    Type(() => type)
  )
