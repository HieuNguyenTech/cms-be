import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { Publication, PublicationSchema } from '../association/schemas/publication.schema'
import { BlogPost, BlogPostSchema } from '../blog/schemas/blog-post.schema'
import { CalendarEvent, CalendarEventSchema } from '../event/schemas/event.schema'
import { LegalDocument, LegalDocumentSchema } from '../legal/schemas/legal-document.schema'
import { Product, ProductSchema } from '../product/schemas/product.schema'
import { ResearchProject, ResearchProjectSchema } from '../research/schemas/research-project.schema'
import { SearchController } from './controllers/search.controller'
import { SearchTerm, SearchTermSchema } from './schemas/search-term.schema'
import { SearchTermService } from './services/search-term.service'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SearchTerm.name, schema: SearchTermSchema },
      { name: Product.name, schema: ProductSchema },
      { name: LegalDocument.name, schema: LegalDocumentSchema },
      { name: BlogPost.name, schema: BlogPostSchema },
      { name: CalendarEvent.name, schema: CalendarEventSchema },
      { name: ResearchProject.name, schema: ResearchProjectSchema },
      { name: Publication.name, schema: PublicationSchema }
    ])
  ],
  controllers: [SearchController],
  providers: [SearchTermService]
})
export class SearchModule {}
