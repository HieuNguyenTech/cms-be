import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import { Public } from '@app/common/decorators/public.decorator'
import { RequirePermissions } from '@app/common/decorators/require-permissions.decorator'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { ParseObjectIdPipe } from '@app/common/validation/parse-object-id.pipe'
import { CONTACT_PERMISSIONS } from '../contact.permissions'
import { SubscribeNewsletterDto } from '../dto/newsletter-subscriber.dto'
import { NewsletterSubscriberResponse } from '../dto/newsletter-subscriber.response'
import { NewsletterSubscriberService } from '../services/newsletter-subscriber.service'

@ApiTags('contacts')
@Controller('contacts/newsletter')
export class NewsletterSubscriberController {
  constructor(private readonly subscriberService: NewsletterSubscriberService) {}

  /** Answers the same for a new and a known address: the list cannot be probed. */
  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: minutes(1), limit: 5 } })
  async subscribe(@Body() { email }: SubscribeNewsletterDto): Promise<{ email: string }> {
    await this.subscriberService.subscribe(email)
    return { email }
  }

  @ApiBearerAuth()
  @Get()
  @RequirePermissions(CONTACT_PERMISSIONS.Read)
  async list(@Query() query: ListQueryDto): Promise<Paginated<NewsletterSubscriberResponse>> {
    return (await this.subscriberService.findPage(query)).map(NewsletterSubscriberResponse.from)
  }

  @ApiBearerAuth()
  @Delete(':id')
  @RequirePermissions(CONTACT_PERMISSIONS.Manage)
  delete(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.subscriberService.delete(id)
  }
}
