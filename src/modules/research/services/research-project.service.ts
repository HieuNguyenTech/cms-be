import { Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { MediaService } from '@app/modules/media/services/media.service'
import {
  CreateResearchProjectDto,
  ReviewResearchProjectDto,
  UpdateResearchProjectDto
} from '../dto/research-project.dto'
import { ResearchProject, ResearchProjectHydrated } from '../schemas/research-project.schema'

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

/** What a visitor may see: approved by an admin and switched on by the editor. */
const VISIBLE: FilterQuery<ResearchProject> = { isPublished: true, approvalStatus: 'approved' }

@Injectable()
export class ResearchProjectService {
  constructor(
    @InjectModel(ResearchProject.name) private readonly researchModel: Model<ResearchProject>,
    private readonly mediaService: MediaService
  ) {}

  /** Every project, for the dashboard. */
  findAll(): Promise<ResearchProjectHydrated[]> {
    return this.researchModel.find().sort({ createdAt: -1, _id: -1 }).exec()
  }

  findVisible(): Promise<ResearchProjectHydrated[]> {
    return this.researchModel.find(VISIBLE).sort({ startYear: -1, _id: -1 }).exec()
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

  /** A new project always waits for an admin. */
  async create(dto: CreateResearchProjectDto): Promise<ResearchProjectHydrated> {
    return this.researchModel.create({
      ...dto,
      slug: await this.uniqueSlug(dto.title.vi || dto.title.en),
      approvalStatus: 'pending'
    })
  }

  async update(id: string, dto: UpdateResearchProjectDto): Promise<ResearchProjectHydrated> {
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
    if (changesContent && project.approvalStatus !== 'pending') {
      project.set({ approvalStatus: 'pending', approvalNote: '', approvedBy: null, approvedAt: null })
    }
    if (dto.title && dto.title.vi !== previousTitle) {
      project.slug = await this.uniqueSlug(dto.title.vi, id)
    }
    const saved = await project.save()
    if (dto.pdfUrl !== undefined && dto.pdfUrl !== previousPdf && previousPdf) {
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
    return project.save()
  }

  async delete(id: string): Promise<void> {
    const project = await this.findById(id)
    await project.deleteOne()
    await this.researchModel.updateMany({ related: id }, { $pull: { related: id } })
    if (project.pdfUrl) await this.mediaService.removeByUrl(project.pdfUrl)
  }
}
