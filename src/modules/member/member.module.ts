import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { SettingsModule } from '../settings/settings.module'
import { RoleModule } from '../role/role.module'
import { UserModule } from '../user/user.module'
import { BranchController } from './controllers/branch.controller'
import { BranchPortalController } from './controllers/branch-portal.controller'
import { MemberController } from './controllers/member.controller'
import { MemberPortalController } from './controllers/member-portal.controller'
import { Branch, BranchSchema } from './schemas/branch.schema'
import { Member, MemberSchema } from './schemas/member.schema'
import { BranchService } from './services/branch.service'
import { MemberAccountService } from './services/member-account.service'
import { MemberAttachmentStorage } from './services/member-attachment.storage'
import { MemberService } from './services/member.service'

import { ApprovalModule } from '../approval/approval.module'

import { BranchJoinApproval } from './services/branch-join.approval'

@Module({
  imports: [
    ApprovalModule,
    MongooseModule.forFeature([
      { name: Member.name, schema: MemberSchema },
      { name: Branch.name, schema: BranchSchema }
    ]),
    UserModule,
    SettingsModule,
    RoleModule
  ],
  controllers: [MemberController, MemberPortalController, BranchController, BranchPortalController],
  providers: [
    BranchJoinApproval,
    MemberService,
    MemberAttachmentStorage,
    MemberAccountService,
    BranchService
  ],
  exports: [MemberService]
})
export class MemberModule {}
