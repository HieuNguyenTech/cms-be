import { OmitType } from '@nestjs/swagger'
import { CreateBlogPostDto, UpdateBlogPostDto } from './blog-post.dto'

/** The office decides the category and the status, and picks the related posts. */
const OFFICE_FIELDS = ['categoryId', 'status', 'relatedPostIds'] as const

export class CreateOwnBlogPostDto extends OmitType(CreateBlogPostDto, OFFICE_FIELDS) {}
export class UpdateOwnBlogPostDto extends OmitType(UpdateBlogPostDto, OFFICE_FIELDS) {}
