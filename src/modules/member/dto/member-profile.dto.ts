import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsEmail, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, ValidateIf } from 'class-validator'

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)

/** May be left empty. */
const Text = (maxLength: number) =>
  applyDecorators(Transform(trim), IsOptional(), IsString(), MaxLength(maxLength))

const Count = () => applyDecorators(IsOptional(), IsInt(), Min(0), Max(100000))

/** What a member shows on the website. It is saved as a whole. */
export class MemberProfileDto {
  /** Introduction of the business. */
  @Text(5000) about?: string

  /** One line on what the business does. */
  @Text(200) activity?: string

  @Text(300) address?: string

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
  @Text(150) representative?: string
  @Text(150) representativeTitle?: string

  /** Varieties in circulation. */
  @Count() circulatingCount?: number
  /** Varieties under protection. */
  @Count() protectedCount?: number
  /** Provinces with an agent. */
  @Count() agentProvinceCount?: number
}
