import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { ContactController } from './controllers/contact.controller'
import { NewsletterSubscriberController } from './controllers/newsletter-subscriber.controller'
import { Contact, ContactSchema } from './schemas/contact.schema'
import { NewsletterSubscriber, NewsletterSubscriberSchema } from './schemas/newsletter-subscriber.schema'
import { ContactService } from './services/contact.service'
import { NewsletterSubscriberService } from './services/newsletter-subscriber.service'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Contact.name, schema: ContactSchema },
      { name: NewsletterSubscriber.name, schema: NewsletterSubscriberSchema }
    ])
  ],
  controllers: [NewsletterSubscriberController, ContactController],
  providers: [ContactService, NewsletterSubscriberService],
  exports: [ContactService]
})
export class ContactModule {}
