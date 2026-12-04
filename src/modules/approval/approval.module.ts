import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { UserModule } from '../user/user.module'
import { AuthModule } from '../auth/auth.module'
import { ApprovalGateway } from './approval.gateway'
import { ApprovalPortalController } from './controllers/approval-portal.controller'
import { ApprovalController } from './controllers/approval.controller'
import { Approval, ApprovalSchema } from './schemas/approval.schema'
import { ApprovalEvents } from './services/approval-events'
import { ApprovalService } from './services/approval.service'

/** Imports no module that has records to approve: they import it and register themselves. */
@Module({
  imports: [
    AuthModule,
    UserModule,
    MongooseModule.forFeature([{ name: Approval.name, schema: ApprovalSchema }])
  ],
  controllers: [ApprovalController, ApprovalPortalController],
  providers: [ApprovalService, ApprovalEvents, ApprovalGateway],
  exports: [ApprovalService]
})
export class ApprovalModule {}
