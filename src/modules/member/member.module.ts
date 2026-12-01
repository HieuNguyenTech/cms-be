import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { SettingsModule } from '../settings/settings.module'
import { RoleModule } from '../role/role.module'
import { UserModule } from '../user/user.module'
import { MemberController } from './controllers/member.controller'
import { MemberPortalController } from './controllers/member-portal.controller'
import { Member, MemberSchema } from './schemas/member.schema'
import { MemberAccountService } from './services/member-account.service'
import { MemberAttachmentStorage } from './services/member-attachment.storage'
import { MemberService } from './services/member.service'

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Member.name, schema: MemberSchema }]),
    UserModule,
    SettingsModule,
    RoleModule
  ],
  controllers: [MemberController, MemberPortalController],
  providers: [MemberService, MemberAttachmentStorage, MemberAccountService],
  exports: [MemberService]
})
export class MemberModule {}
