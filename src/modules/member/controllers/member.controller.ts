import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import { FastifyReply } from 'fastify'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { sendPdf } from '@app/common/http/send-pdf'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import {
  CreateMemberApplicationDto,
  CreateMemberDto,
  ImportMembersDto,
  MemberDirectoryQueryDto,
  MemberExportQueryDto,
  MemberQueryDto,
  UpdateMemberDto
} from '../dto/member.dto'
import { PublicProfileResponse } from '../dto/member-profile.response'
import {
  MemberApplicationResponse,
  MemberDirectoryResponse,
  MemberImportResponse,
  MemberResponse
} from '../dto/member.response'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { MemberService } from '../services/member.service'

@ApiTags('members')
@Controller('members')
export class MemberController {
  constructor(private readonly memberService: MemberService) {}

  @Public()
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  @Post('applications')
  async apply(@Body() dto: CreateMemberApplicationDto): Promise<MemberApplicationResponse> {
    return MemberApplicationResponse.from(await this.memberService.apply(dto))
  }

  @Public()
  @Get('directory')
  async directory(@Query() query: MemberDirectoryQueryDto): Promise<Paginated<MemberDirectoryResponse>> {
    return (await this.memberService.directory(query)).map(MemberDirectoryResponse.from)
  }

  @Public()
  @Get('directory/:id')
  async profile(@Param('id', ParseObjectIdPipe) id: string): Promise<PublicProfileResponse> {
    const member = await this.memberService.findPublic(id)
    return PublicProfileResponse.from(member, await this.memberService.findRelated(member))
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async list(@Query() query: MemberQueryDto): Promise<Paginated<MemberResponse>> {
    return (await this.memberService.findPage(query)).map(MemberResponse.from)
  }

  /** All the members with the statuses, unpaged, for a spreadsheet. */
  @ApiBearerAuth()
  @Get('export')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async export(@Query() query: MemberExportQueryDto): Promise<MemberResponse[]> {
    return (await this.memberService.findForExport(query)).map(MemberResponse.from)
  }

  /** Adds members from a spreadsheet, approved at once like `create`. */
  @ApiBearerAuth()
  @Post('import')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  importMembers(@Body() dto: ImportMembersDto): Promise<MemberImportResponse> {
    return this.memberService.importMany(dto.members, dto.sendInvitation ?? true)
  }

  @ApiBearerAuth()
  @Get(':id')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<MemberResponse> {
    return MemberResponse.from(await this.memberService.findById(id))
  }

  @ApiBearerAuth()
  @Get(':id/attachments/:attachmentId')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async download(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('attachmentId', ParseObjectIdPipe) attachmentId: string,
    @Res() reply: FastifyReply
  ): Promise<FastifyReply> {
    const { attachment, stream } = await this.memberService.openAttachment(id, attachmentId)
    return sendPdf(reply, attachment.originalName, stream)
  }

  /** Adds a member who is approved at once, and opens their account. */
  @ApiBearerAuth()
  @Post()
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  async create(@Body() dto: CreateMemberDto): Promise<MemberResponse> {
    return MemberResponse.from(await this.memberService.create(dto))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateMemberDto
  ): Promise<MemberResponse> {
    return MemberResponse.from(await this.memberService.update(id, dto))
  }

  /** Sends the member a new temporary password. */
  @ApiBearerAuth()
  @Post(':id/invitation')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 10 } })
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  async resendInvitation(@Param('id', ParseObjectIdPipe) id: string): Promise<MemberResponse> {
    return MemberResponse.from(await this.memberService.resendInvitation(id))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.memberService.delete(id)
  }
}
