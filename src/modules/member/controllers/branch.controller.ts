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
  Query
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { AddBranchMembersDto, BranchQueryDto, CreateBranchDto, UpdateBranchDto } from '../dto/branch.dto'
import {
  BranchMemberResponse,
  BranchResponse,
  PublicBranchMemberResponse,
  PublicBranchResponse
} from '../dto/branch.response'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { BranchService } from '../services/branch.service'

/** The branches of the association and who is in them. Part of managing members. */
@ApiTags('branches')
@ApiBearerAuth()
@Controller('branches')
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  @Get()
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async list(): Promise<BranchResponse[]> {
    return (await this.branchService.findAll()).map(BranchResponse.from)
  }

  /** One page of the dashboard table, searched and filtered by status. */
  @Get('search')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async search(@Query() query: BranchQueryDto): Promise<Paginated<BranchResponse>> {
    return (await this.branchService.search(query)).map(BranchResponse.from)
  }

  /** Public branch network used by the website. */
  @Public()
  @Get('public')
  async publicList(): Promise<PublicBranchResponse[]> {
    return (await this.branchService.findAll()).map(PublicBranchResponse.from)
  }

  @Public()
  @Get('public/:id')
  async publicGet(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: ListQueryDto
  ): Promise<{ branch: PublicBranchResponse; members: PublicBranchMemberResponse[] }> {
    const counted = await this.branchService.findCounted(id)
    const members = await this.branchService.findMembers(id, query)
    return {
      branch: PublicBranchResponse.from(counted),
      members: members.items.map(PublicBranchMemberResponse.from)
    }
  }

  @Get(':id')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<BranchResponse> {
    return BranchResponse.from(await this.branchService.findCounted(id))
  }

  @Post()
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  async create(@Body() dto: CreateBranchDto): Promise<BranchResponse> {
    return BranchResponse.from(await this.branchService.create(dto))
  }

  @Patch(':id')
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateBranchDto
  ): Promise<BranchResponse> {
    return BranchResponse.from(await this.branchService.update(id, dto))
  }

  @Delete(':id')
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.branchService.delete(id)
  }

  @Get(':id/members')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async members(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: ListQueryDto
  ): Promise<Paginated<BranchMemberResponse>> {
    return (await this.branchService.findMembers(id, query)).map(BranchMemberResponse.from)
  }

  /** The members who are not in this branch. */
  @Get(':id/candidates')
  @RequirePermissions(MEMBER_PERMISSIONS.Read)
  async candidates(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: ListQueryDto
  ): Promise<Paginated<BranchMemberResponse>> {
    return (await this.branchService.findCandidates(id, query)).map(BranchMemberResponse.from)
  }

  @Post(':id/members')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  async addMembers(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AddBranchMembersDto
  ): Promise<BranchResponse> {
    return BranchResponse.from(await this.branchService.addMembers(id, dto.memberIds))
  }

  @Delete(':id/members/:memberId')
  @RequirePermissions(MEMBER_PERMISSIONS.Manage)
  removeMember(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('memberId', ParseObjectIdPipe) memberId: string
  ): Promise<void> {
    return this.branchService.removeMember(id, memberId)
  }
}
