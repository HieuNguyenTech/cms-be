import { Body, Controller, Delete, Get, Param, Post, Put, Res } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { FastifyReply } from 'fastify'
import type { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { sendPdf } from '@app/common/http/send-pdf'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { MEMBER_PERMISSIONS } from '../../member/member.permissions'
import { SaveVarietyDto } from '../dto/variety.dto'
import { VarietyResponse } from '../dto/variety.response'
import { VarietyService } from '../services/variety.service'

/** The varieties of the signed-in member. */
@ApiTags('member-portal')
@ApiBearerAuth()
@Controller('member-portal/varieties')
@RequirePermissions(MEMBER_PERMISSIONS.Portal)
export class VarietyPortalController {
  constructor(private readonly varietyService: VarietyService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<VarietyResponse[]> {
    const varieties = await this.varietyService.findOwnList(user.id)
    return varieties.map((variety) => VarietyResponse.fromReview(variety))
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: SaveVarietyDto): Promise<VarietyResponse> {
    return VarietyResponse.fromReview(await this.varietyService.create(user.id, dto))
  }

  @Put(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: SaveVarietyDto
  ): Promise<VarietyResponse> {
    return VarietyResponse.fromReview(await this.varietyService.update(user.id, id, dto))
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthUser, @Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.varietyService.deleteOwn(user.id, id)
  }

  @Get(':id/document')
  async document(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Res() reply: FastifyReply
  ) {
    const variety = await this.varietyService.findOwn(user.id, id)
    const { name, stream } = await this.varietyService.openDocument(variety)
    return sendPdf(reply, name, stream)
  }
}
