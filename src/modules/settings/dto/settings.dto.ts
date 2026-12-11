import { applyDecorators } from '@nestjs/common'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** May be left empty. */
const Text = (maxLength: number) =>
  applyDecorators(Transform(trim), IsOptional(), IsString(), MaxLength(maxLength))

/** May be left empty. */
const Url = () =>
  applyDecorators(
    Transform(trim),
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false }),
    MaxLength(2000)
  )

export class LocalizedValueDto {
  @Text(500) vi?: string
  @Text(500) en?: string
}

const Localized = () =>
  applyDecorators(
    IsOptional(),
    IsObject(),
    ValidateNested(),
    Type(() => LocalizedValueDto)
  )

export class ContactSettingsDto {
  @Localized() address?: LocalizedValueDto
  @Text(50) phone?: string
  @Text(50) fax?: string

  @Transform(trim)
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsEmail()
  @MaxLength(254)
  email?: string

  @Url() website?: string
  @Url() mapUrl?: string
  @Text(4000) mapEmbed?: string
}

export class SocialLinkDto {
  @Transform(trim) @IsString() @MaxLength(30) icon: string

  /** A link, an email or a phone number. */
  @Transform(trim) @IsString() @MaxLength(2000) url: string
}

export class SiteSettingsDto {
  @Localized() nameLine1?: LocalizedValueDto
  @Localized() nameLine2?: LocalizedValueDto
  @Text(100) tagline?: string
  @Localized() slogan?: LocalizedValueDto
  @Localized() about?: LocalizedValueDto
  @Localized() copyright?: LocalizedValueDto
  @Localized() description?: LocalizedValueDto
  @Url() logoUrl?: string
  /** Files the footer opens: terms of use and privacy policy. */
  @Url() termsUrl?: string
  @Url() privacyUrl?: string
  /** Application form members download on the join page. */
  @Url() applicationFormUrl?: string
  @Url() facebookUrl?: string
  @Url() youtubeUrl?: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => SocialLinkDto)
  socialLinks?: SocialLinkDto[]
}

export class MailSettingsDto {
  /** Empty: the server of the environment is used, if there is one. */
  @Text(253) host?: string

  @IsOptional() @IsInt() @Min(1) @Max(65535) port?: number
  @Text(254) user?: string

  /** Omit to keep the saved one. Never returned by the API. */
  @IsOptional() @IsString() @MaxLength(500) password?: string

  /** Defaults to `user`. */
  @Text(254) from?: string

  /** Sign-in page written in the invitation of a member. */
  @Url() loginUrl?: string
}

export class TestMailDto {
  @Transform(trim) @IsEmail() @MaxLength(254) to: string
}
