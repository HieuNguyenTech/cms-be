import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { minutes, Throttle } from '@nestjs/throttler'
import { Public } from '@app/common/decorators/public.decorator'
import { RecordSearchDto } from '../dto/search-term.dto'
import { SearchTermService } from '../services/search-term.service'

@ApiTags('search')
@Controller('search')
export class SearchController {
  constructor(private readonly terms: SearchTermService) {}

  @Public()
  @Get('popular')
  popular(): Promise<string[]> {
    return this.terms.popular()
  }

  /** The website reports what a visitor searched for. */
  @Public()
  @Throttle({ default: { ttl: minutes(1), limit: 10 } })
  @Post('terms')
  @HttpCode(HttpStatus.NO_CONTENT)
  record(@Body() { term }: RecordSearchDto): Promise<void> {
    return this.terms.record(term)
  }
}
