import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model, Types } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { MediaService } from '@app/modules/media/services/media.service'
import {
  CreateResearchProjectDto,
  ReviewResearchProjectDto,
  UpdateResearchProjectDto
} from '../dto/research-project.dto'
import { ResearchProject, ResearchProjectHydrated } from '../schemas/research-project.schema'

import { ApprovalStatus, ApprovalType } from '../../approval/approval.types'
import { ApprovalService } from '../../approval/services/approval.service'

/** `Chọn tạo giống lúa` becomes `chon-tao-giong-lua`. */
function toSlug(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'de-tai'
  )
}

/** The review of a record that its author may approve themselves. */
const approvedBy = (reviewerId: string) => ({
  approvalStatus: 'approved' as const,
  approvalNote: '',
  approvedBy: reviewerId,
  approvedAt: new Date()
})

/** What a visitor may see: approved by an admin and switched on by the editor. */
const VISIBLE: FilterQuery<ResearchProject> = { isPublished: true, approvalStatus: 'approved' }

@Injectable()
export class ResearchProjectService {
  constructor(
    @InjectModel(ResearchProject.name) private readonly researchModel: Model<ResearchProject>,
    private readonly mediaService: MediaService,
    private readonly approvals: ApprovalService
  ) {}

  /** One page of every project, for the dashboard. */
  findPage(query: ListQueryDto): Promise<Paginated<ResearchProjectHydrated>> {
    return paginate(this.researchModel, query, {
      // Drafts of members are not sent yet: the office does not see them.
      filter: { approvalStatus: { $ne: 'draft' } },
      searchFields: ['title.vi', 'title.en', 'code', 'leader'],
      sort: { createdAt: -1 }
    })
  }

  findVisible(): Promise<ResearchProjectHydrated[]> {
    return this.researchModel.find(VISIBLE).sort({ startYear: -1, _id: -1 }).exec()
  }

  /** One page of the projects a visitor may see whose title or code contains the text. */
  searchVisible(query: ListQueryDto): Promise<Paginated<ResearchProjectHydrated>> {
    return paginate(this.researchModel, query, {
      filter: VISIBLE,
      searchFields: ['title.vi', 'title.en', 'code'],
      sort: { startYear: -1 }
    })
  }

  async findById(id: string): Promise<ResearchProjectHydrated> {
    const project = await this.researchModel.findById(id).exec()
    if (!project) throw new NotFoundException('Research project not found')
    return project
  }

  async findVisibleBySlug(slug: string): Promise<ResearchProjectHydrated> {
    const project = await this.researchModel.findOne({ slug, ...VISIBLE }).exec()
    if (!project) throw new NotFoundException('Research project not found')
    return project
  }

  /** A slug no other project has: `de-tai`, then `de-tai-2`... */
  private async uniqueSlug(title: string, exceptId?: string): Promise<string> {
    const base = toSlug(title)
    for (let n = 1; ; n++) {
      const slug = n === 1 ? base : `${base}-${n}`
      const taken = await this.researchModel.exists({
        slug,
        ...(exceptId ? { _id: { $ne: exceptId } } : {})
      })
      if (!taken) return slug
    }
  }

  /**
   * A project of a member is a draft until sent. One of the office is approved at once when its
   * author may approve (`approverId`), and waits otherwise.
   */
  async create(
    dto: CreateResearchProjectDto,
    { memberId, approverId }: { memberId?: Types.ObjectId; approverId?: string } = {}
  ): Promise<ResearchProjectHydrated> {
    return this.researchModel.create({
      ...dto,
      slug: await this.uniqueSlug(dto.title.vi || dto.title.en),
      memberId,
      ...(approverId ? approvedBy(approverId) : { approvalStatus: memberId ? 'draft' : 'pending' })
    })
  }

  /** `approverId` is given when the editor may approve: their change needs no second look. */
  async update(
    id: string,
    dto: UpdateResearchProjectDto,
    approverId?: string
  ): Promise<ResearchProjectHydrated> {
    const project = await this.findById(id)
    const previousPdf = project.pdfUrl
    const previousTitle = project.title.vi
    const changesContent = Object.keys(dto).some((key) => key !== 'isPublished')
    project.set({
      ...dto,
      // A project is never related to itself.
      ...(dto.related ? { related: dto.related.filter((item) => item !== id) } : {})
    })
    // Edited after approval, so the admin must look at it again.
    // A draft or rejected project of a member waits only once the member sends it.
    const reviewed = project.memberId ? ['approved'] : ['approved', 'rejected']
    if (changesContent && approverId) {
      // A project of a member is decided through its request, never by an edit.
      if (!project.memberId) project.set(approvedBy(approverId))
    } else if (changesContent && reviewed.includes(project.approvalStatus)) {
      project.set({ approvalStatus: 'pending', approvalNote: '', approvedBy: null, approvedAt: null })
    }
    if (dto.title && dto.title.vi !== previousTitle) {
      project.slug = await this.uniqueSlug(dto.title.vi, id)
    }
    const saved = await project.save()
    if (!project.memberId && dto.pdfUrl !== undefined && dto.pdfUrl !== previousPdf && previousPdf) {
      await this.mediaService.removeByUrl(previousPdf)
    }
    return saved
  }

  async review(
    id: string,
    dto: ReviewResearchProjectDto,
    reviewerId: string
  ): Promise<ResearchProjectHydrated> {
    const project = await this.findById(id)
    const decided = dto.approvalStatus !== 'pending'
    project.set({
      approvalStatus: dto.approvalStatus,
      approvalNote: dto.approvalNote ?? '',
      approvedBy: decided ? reviewerId : null,
      approvedAt: decided ? new Date() : null
    })
    const saved = await project.save()
    if (dto.approvalStatus === 'approved' || dto.approvalStatus === 'rejected') {
      const status = dto.approvalStatus === 'approved' ? ApprovalStatus.Approved : ApprovalStatus.Rejected
      await this.approvals.settle(ApprovalType.Research, id, status, reviewerId, dto.approvalNote)
    }
    return saved
  }

  async delete(id: string): Promise<void> {
    const project = await this.findById(id)
    await project.deleteOne()
    await this.researchModel.updateMany({ related: id }, { $pull: { related: id } })
    if (!project.memberId && project.pdfUrl) await this.mediaService.removeByUrl(project.pdfUrl)
    await this.approvals.discard(ApprovalType.Research, id)
  }
}
