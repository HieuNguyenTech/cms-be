import { Injectable, OnModuleInit } from '@nestjs/common'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { ResearchProjectResponse } from '../dto/research-project.response'
import { ApprovalType } from '../../approval/approval.types'
import { OwnedContent } from '../../approval/owned-content'
import { ApprovalService } from '../../approval/services/approval.service'
import { MemberService } from '../../member/services/member.service'
import { RESEARCH_PERMISSIONS } from '../research.permissions'
import { CreateOwnResearchDto, UpdateOwnResearchDto } from '../dto/research-portal.dto'
import { ResearchProject, ResearchProjectHydrated } from '../schemas/research-project.schema'
import { ResearchProjectService } from './research-project.service'

/** What a signed-in member writes themselves. */
@Injectable()
export class ResearchPortalService implements OnModuleInit {
  private owned: OwnedContent<ResearchProject>

  constructor(
    @InjectModel(ResearchProject.name) private readonly model: Model<ResearchProject>,
    private readonly projects: ResearchProjectService,
    private readonly members: MemberService,
    private readonly approvals: ApprovalService
  ) {}

  onModuleInit() {
    this.owned = new OwnedContent<ResearchProject>(this.model, this.members, this.approvals, {
      type: ApprovalType.Research,
      permission: RESEARCH_PERMISSIONS.Approve,
      name: 'Research project',
      title: (project) => project.title.vi || project.title.en || '',
      isApproved: (project) => project.approvalStatus === 'approved',
      submitted: (project) => {
        project.set({ approvalStatus: 'pending', approvalNote: '' })
      },
      withdrawn: (project) => {
        project.approvalStatus = 'draft'
      },
      approve: (project, reviewerId) => {
        const review = { approvalStatus: 'approved', approvalNote: '', approvedBy: reviewerId }
        project.set({ ...review, approvedAt: new Date() })
      },
      reject: (project, reason, reviewerId) => {
        const review = { approvalStatus: 'rejected', approvalNote: reason, approvedBy: reviewerId }
        project.set({ ...review, approvedAt: new Date() })
      },
      show: (project, isPublished) => {
        project.isPublished = isPublished
      },
      view: (project) => ResearchProjectResponse.from(project),
      remove: (id) => this.projects.delete(id)
    })
  }

  findPage(userId: string, query: ListQueryDto): Promise<Paginated<ResearchProjectHydrated>> {
    return this.owned.findPage(userId, query, ['title.vi', 'title.en', 'code'])
  }

  findOne(userId: string, id: string): Promise<ResearchProjectHydrated> {
    return this.owned.findOne(userId, id)
  }

  async create(userId: string, dto: CreateOwnResearchDto): Promise<ResearchProjectHydrated> {
    const memberId = await this.owned.memberId(userId)
    // Hidden until its owner shows it, which takes an approval first.
    return this.projects.create({ ...dto, isPublished: false }, { memberId })
  }

  update(userId: string, id: string, dto: UpdateOwnResearchDto): Promise<ResearchProjectHydrated> {
    return this.owned.change(userId, id, () => this.projects.update(id, dto))
  }

  setVisibility(userId: string, id: string, isPublished: boolean): Promise<ResearchProjectHydrated> {
    return this.owned.setVisibility(userId, id, isPublished)
  }

  delete(userId: string, id: string): Promise<void> {
    return this.owned.delete(userId, id)
  }
}
