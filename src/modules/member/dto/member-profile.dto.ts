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
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested
} from 'class-validator'
import { MAX_PROFILE_IMAGE_LENGTH, MAX_REPRESENTATIVES } from '../member.limits'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** May be left empty. */
const Text = (maxLength: number) =>
  applyDecorators(Transform(trim), IsOptional(), IsString(), MaxLength(maxLength))

const Count = () => applyDecorators(IsOptional(), IsInt(), Min(0), Max(100000))

/** A nested object that may be left out. */
const Nested = (type: new () => object) =>
  applyDecorators(
    IsOptional(),
    IsObject(),
    ValidateNested(),
    Type(() => type)
  )

/** An image sent as a data URL. May be left empty. */
const Image = () =>
  applyDecorators(
    Transform(trim),
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsString(),
    MaxLength(MAX_PROFILE_IMAGE_LENGTH),
    Matches(/^data:image\/(jpeg|png|webp);base64,/)
  )

/** One text per website language. Each may be left empty. */
export class ProfileActivityDto {
  @Text(200) vi?: string
  @Text(200) en?: string
}

export class ProfileAboutDto {
  @Text(5000) vi?: string
  @Text(5000) en?: string
}

export class ProfileAddressDto {
  @Text(300) vi?: string
  @Text(300) en?: string
}

export class ProfileTitleDto {
  @Text(150) vi?: string
  @Text(150) en?: string
}

export class ProfileRepresentativeDto {
  @Text(150) name?: string
  @Nested(ProfileTitleDto) title?: ProfileTitleDto
  @Image() image?: string
}

/** What a member shows on the website. It is saved as a whole. */
export class MemberProfileDto {
  /** Introduction of the business. */
  @Nested(ProfileAboutDto) about?: ProfileAboutDto

  /** One line on what the business does. */
  @Nested(ProfileActivityDto) activity?: ProfileActivityDto

  @Nested(ProfileAddressDto) address?: ProfileAddressDto

  @Transform(trim)
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(500)
  website?: string

  @Transform(trim)
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsEmail()
  @MaxLength(254)
  publicEmail?: string

  @Text(30) publicPhone?: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_REPRESENTATIVES)
  @ValidateNested({ each: true })
  @Type(() => ProfileRepresentativeDto)
  representatives?: ProfileRepresentativeDto[]

  @Image() profileImage?: string

  /** Logo of a company. */
  @Image() logo?: string

  /** Varieties in circulation. */
  @Count() circulatingCount?: number
  /** Varieties under protection. */
  @Count() protectedCount?: number
  /** Provinces with an agent. */
  @Count() agentProvinceCount?: number
}
