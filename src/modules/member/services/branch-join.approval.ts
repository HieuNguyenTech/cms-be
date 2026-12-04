import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common'
import { ApprovalType } from '../../approval/approval.types'
import { ApprovalService } from '../../approval/services/approval.service'
import { MEMBER_PERMISSIONS } from '../member.permissions'
import { BranchStatus } from '../schemas/branch.schema'
import { BranchService } from './branch.service'
import { MemberService } from './member.service'

/** A member asks to join a branch; approving it puts them in. */
@Injectable()
export class BranchJoinApproval implements OnModuleInit {
  constructor(
    private readonly approvals: ApprovalService,
    private readonly branches: BranchService,
    private readonly members: MemberService
  ) {}

  onModuleInit() {
    this.members.registerDeletion((memberId) => this.approvals.removeOfMember(memberId))
    this.approvals.register({
      type: ApprovalType.BranchJoin,
      permission: MEMBER_PERMISSIONS.Manage,
      prepare: async (userId, branchId) => {
        const member = await this.members.findOwn(userId)
        const { branch } = await this.branches.findCounted(branchId)
        if (branch.status !== BranchStatus.Active) throw new BadRequestException('This branch is not active')
        if (member.branches.includes(branch.name))
          throw new BadRequestException('You are already in this branch')
        // One waiting request per member and branch.
        const memberId = member.id as string
        const key = `${memberId}:${branchId}`
        return { targetId: branchId, key, memberId, memberName: member.name, title: branch.name }
      },
      record: async ({ targetId, memberId }) => {
        const { branch, memberCount } = await this.branches.findCounted(targetId)
        const member = await this.members.findById(memberId)
        return {
          name: branch.name,
          scope: branch.scope ?? '',
          description: branch.description ?? '',
          memberCount,
          memberName: member.name,
          currentBranch: member.branches.join(', '),
          province: member.province ?? ''
        }
      },
      approve: async ({ targetId, memberId }) => {
        await this.branches.addMembers(targetId, [memberId])
      },
      reject: () => Promise.resolve()
    })
  }
}
