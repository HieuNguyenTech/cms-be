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
import { minutes, Throttle } from '@nestjs/throttler'
import { AuthUser } from '@app/common/auth/auth-user'
import { CurrentUser } from '@app/common/decorators/current-user.decorator'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { CONTACT_PERMISSIONS } from '../contact.permissions'
import { ContactQueryDto, CreateContactDto, ReplyContactDto, UpdateContactDto } from '../dto/contact.dto'
import { ContactResponse } from '../dto/contact.response'
import { ContactService } from '../services/contact.service'

@ApiTags('contacts')
@Controller('contacts')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Public()
  @Post()
  async create(@Body() dto: CreateContactDto): Promise<ContactResponse> {
    return ContactResponse.from(await this.contactService.create(dto))
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions(CONTACT_PERMISSIONS.Read)
  async list(@Query() query: ContactQueryDto): Promise<Paginated<ContactResponse>> {
    return (await this.contactService.findPage(query)).map(ContactResponse.from)
  }

  @ApiBearerAuth()
  @Get(':id')
  @RequirePermissions(CONTACT_PERMISSIONS.Read)
  async get(@Param('id', ParseObjectIdPipe) id: string): Promise<ContactResponse> {
    return ContactResponse.from(await this.contactService.findById(id))
  }

  @ApiBearerAuth()
  @Patch(':id')
  @RequirePermissions(CONTACT_PERMISSIONS.Manage)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateContactDto
  ): Promise<ContactResponse> {
    return ContactResponse.from(await this.contactService.update(id, dto))
  }

  @ApiBearerAuth()
  @Post(':id/reply')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 10 } })
  @RequirePermissions(CONTACT_PERMISSIONS.Manage)
  async reply(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReplyContactDto,
    @CurrentUser() user: AuthUser
  ): Promise<ContactResponse> {
    return ContactResponse.from(await this.contactService.reply(id, dto, user))
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(CONTACT_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.contactService.delete(id)
  }
}
