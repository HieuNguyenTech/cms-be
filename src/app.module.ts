import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { minutes, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { ConfigModule } from './config/config.module'
import { CacheModule } from './core/cache/cache.module'
import { DatabaseModule } from './core/database/database.module'
import { MailModule } from './core/mail/mail.module'
import { ApprovalModule } from './modules/approval/approval.module'
import { PublishingModule } from './modules/publishing/publishing.module'
import { AssociationModule } from './modules/association/association.module'
import { AuthModule } from './modules/auth/auth.module'
import { BlogModule } from './modules/blog/blog.module'
import { EventModule } from './modules/event/event.module'
import { HealthModule } from './modules/health/health.module'
import { RoleModule } from './modules/role/role.module'
import { SeedModule } from './modules/seed/seed.module'
import { SettingsModule } from './modules/settings/settings.module'
import { UserModule } from './modules/user/user.module'
import { ContactModule } from './modules/contact/contact.module'
import { MediaModule } from './modules/media/media.module'
import { MemberModule } from './modules/member/member.module'
import { ProductModule } from './modules/product/product.module'
import { LegalModule } from './modules/legal/legal.module'
import { ResearchModule } from './modules/research/research.module'
import { ReportModule } from './modules/report/report.module'
import { SearchModule } from './modules/search/search.module'

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    CacheModule,
    MailModule,
    // Counters are kept in memory, per instance. Use a Redis storage when running several instances.
    ThrottlerModule.forRoot([{ ttl: minutes(1), limit: 300 }]),
    HealthModule,
    // AuthModule registers the global auth guards.
    AuthModule,
    SettingsModule,
    RoleModule,
    UserModule,
    ContactModule,
    AssociationModule,
    BlogModule,
    SeedModule,
    MediaModule,
    MemberModule,
    EventModule,
    ProductModule,
    LegalModule,
    ResearchModule,
    ApprovalModule,
    PublishingModule,
    ReportModule,
    SearchModule
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
})
export class AppModule {}
