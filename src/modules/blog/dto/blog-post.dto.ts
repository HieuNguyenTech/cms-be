import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateIf
} from 'class-validator'
import { PaginationQueryDto } from '@app/common/pagination/pagination'
import { IsOmittable } from '@app/common/validation/is-omittable.decorator'
import {
  IsLocalized,
  LocalizedCaptionDto,
  LocalizedContentDto,
  LocalizedDescriptionDto,
  LocalizedNameDto,
  LocalizedSlugDto
} from '../../association/dto/localized-text.dto'
import { BlogPostStatus } from '../schemas/blog-post.schema'
import { LocalizedListDto } from './localized-list.dto'

/** May be omitted. An empty string removes the image. */
const ImageUrl = () =>
  applyDecorators(
    ValidateIf((_, value) => value !== undefined && value !== ''),
    IsUrl({ protocols: ['http', 'https'], require_protocol: true, require_tld: false }),
    MaxLength(2000)
  )

const RelatedPostIds = () =>
  applyDecorators(IsOmittable(), IsArray(), ArrayMaxSize(10), ArrayUnique(), IsMongoId({ each: true }))

export class CreateBlogPostDto {
  @IsMongoId()
  categoryId: string

  @IsOmittable()
  @IsIn(Object.values(BlogPostStatus))
  status?: BlogPostStatus

  @IsLocalized(LocalizedNameDto)
  title: LocalizedNameDto

  @IsLocalized(LocalizedSlugDto)
  slug: LocalizedSlugDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(LocalizedContentDto)
  content?: LocalizedContentDto

  @IsOmittable()
  @IsLocalized(LocalizedListDto)
  tags?: LocalizedListDto

  @ImageUrl()
  coverImageUrl?: string

  @ImageUrl()
  featuredImageUrl?: string

  @RelatedPostIds()
  relatedPostIds?: string[]

  @ImageUrl()
  seoImageUrl?: string

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  seoTitle?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  seoDescription?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(LocalizedListDto)
  seoKeywords?: LocalizedListDto
}

/** A localized field is replaced as a whole, so it must be sent with every language. */
export class UpdateBlogPostDto {
  @IsOmittable()
  @IsMongoId()
  categoryId?: string

  @IsOmittable()
  @IsIn(Object.values(BlogPostStatus))
  status?: BlogPostStatus

  @IsOmittable()
  @IsLocalized(LocalizedNameDto)
  title?: LocalizedNameDto

  @IsOmittable()
  @IsLocalized(LocalizedSlugDto)
  slug?: LocalizedSlugDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  description?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(LocalizedContentDto)
  content?: LocalizedContentDto

  @IsOmittable()
  @IsLocalized(LocalizedListDto)
  tags?: LocalizedListDto

  @ImageUrl()
  coverImageUrl?: string

  @ImageUrl()
  featuredImageUrl?: string

  @RelatedPostIds()
  relatedPostIds?: string[]

  @ImageUrl()
  seoImageUrl?: string

  @IsOmittable()
  @IsLocalized(LocalizedCaptionDto)
  seoTitle?: LocalizedCaptionDto

  @IsOmittable()
  @IsLocalized(LocalizedDescriptionDto)
  seoDescription?: LocalizedDescriptionDto

  @IsOmittable()
  @IsLocalized(LocalizedListDto)
  seoKeywords?: LocalizedListDto
}

export class BlogPostQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsMongoId()
  categoryId?: string

  /** Matches a tag in any language. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  tag?: string
}

/** For managers, who also see drafts. */
export class ManageBlogPostQueryDto extends BlogPostQueryDto {
  @IsOptional()
  @IsIn(Object.values(BlogPostStatus))
  status?: BlogPostStatus
}
