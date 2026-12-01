import { Body, Controller, Delete, Get, Param, Patch, Query, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { FastifyReply } from 'fastify'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { sendPdf } from '@app/common/http/send-pdf'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { PublicVarietyQueryDto, ReviewVarietyDto, VarietyQueryDto } from '../dto/variety.dto'
import { PublicVarietyResponse, VarietyResponse } from '../dto/variety.response'
import { VarietyService } from '../services/variety.service'
import { VARIETY_PERMISSIONS } from '../variety.permissions'

@ApiTags('varieties')
@Controller('varieties')
export class VarietyController {
  constructor(private readonly varietyService: VarietyService) {}

  @Public()
  @Get()
  async list(@Query() { memberId }: PublicVarietyQueryDto): Promise<PublicVarietyResponse[]> {
    return (await this.varietyService.findPublic(memberId)).map(PublicVarietyResponse.from)
  }

  @Public()
  @Get(':id/document')
  async document(@Param('id', ParseObjectIdPipe) id: string, @Res() reply: FastifyReply) {
    const variety = await this.varietyService.findPublicById(id)
    const { name, stream } = await this.varietyService.openDocument(variety)
    return sendPdf(reply, name, stream)
  }

  @ApiBearerAuth()
  @Get('manage')
  @RequirePermissions(VARIETY_PERMISSIONS.Read)
  async manageList(@Query() query: VarietyQueryDto): Promise<Paginated<VarietyResponse>> {
    const { page, names } = await this.varietyService.findPage(query)
    return page.map((variety) => VarietyResponse.fromReview(variety, names.get(variety.memberId.toString())))
  }

  @ApiBearerAuth()
  @Get('manage/:id/document')
  @RequirePermissions(VARIETY_PERMISSIONS.Read)
  async manageDocument(@Param('id', ParseObjectIdPipe) id: string, @Res() reply: FastifyReply) {
    const variety = await this.varietyService.findById(id)
    const { name, stream } = await this.varietyService.openDocument(variety)
    return sendPdf(reply, name, stream)
  }

  @ApiBearerAuth()
  @Patch('manage/:id')
  @RequirePermissions(VARIETY_PERMISSIONS.Manage)
  async review(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReviewVarietyDto
  ): Promise<VarietyResponse> {
    return VarietyResponse.fromReview(await this.varietyService.review(id, dto))
  }

  @ApiBearerAuth()
  @Delete('manage/:id')
  @RequirePermissions(VARIETY_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.varietyService.delete(id)
  }
}
