import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { ASSOCIATION_PERMISSIONS } from '../association.permissions'
import {
  CreateIntroductionCategoryDto,
  UpdateIntroductionCategoryDto
} from '../dto/introduction-category.dto'
import { IntroductionCategoryResponse } from '../dto/introduction-category.response'
import { IntroductionCategoryService } from '../services/introduction-category.service'

@ApiTags('association')
@Controller('association/introduction-categories')
export class IntroductionCategoryController {
  constructor(private readonly categoryService: IntroductionCategoryService) {}

  @Public()
  @Get()
  async list(): Promise<IntroductionCategoryResponse[]> {
    return (await this.categoryService.findAll()).map(IntroductionCategoryResponse.from)
  }

  @Public()
  @Get(':id')
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<IntroductionCategoryResponse> {
    return IntroductionCategoryResponse.from(await this.categoryService.findById(id))
  }

  @ApiBearerAuth()
  @Post()
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async create(@Body() dto: CreateIntroductionCategoryDto): Promise<IntroductionCategoryResponse> {
    return IntroductionCategoryResponse.from(await this.categoryService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateIntroductionCategoryDto
  ): Promise<IntroductionCategoryResponse> {
    return IntroductionCategoryResponse.from(await this.categoryService.update(id, dto))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(ASSOCIATION_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.categoryService.delete(id)
  }
}
