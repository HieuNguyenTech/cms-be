import { Controller, Get } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { IntroductionCategoryResponse } from '../dto/introduction-category.response'
import { IntroductionResponse } from '../dto/introduction.response'
import { INTRODUCTION_SLUG } from '../schemas/introduction-category.schema'
import { IntroductionCategoryService } from '../services/introduction-category.service'

@ApiTags('association')
@Controller('association/introduction')
export class IntroductionController {
  constructor(private readonly categoryService: IntroductionCategoryService) {}

  @Public()
  @Get()
  async get(): Promise<IntroductionResponse> {
    const categories = await this.categoryService.findAll()
    return { slug: INTRODUCTION_SLUG, categories: categories.map(IntroductionCategoryResponse.from) }
  }
}
