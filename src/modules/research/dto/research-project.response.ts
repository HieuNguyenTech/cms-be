import { LocalizedText } from '../../association/schemas/localized-text.schema'
import { ResearchApprovalStatus, ResearchProjectStatus } from '../research.types'
import { ResearchProjectHydrated } from '../schemas/research-project.schema'

const pair = (text?: LocalizedText): LocalizedText => ({ vi: text?.vi ?? '', en: text?.en ?? '' })

export class ResearchProjectResponse {
  id: string
  slug: string
  code: string
  title: LocalizedText
  status: ResearchProjectStatus
  field: LocalizedText
  leader: string
  hostOrganization: LocalizedText
  startYear: number | null
  endYear: number | null
  objective: LocalizedText
  contents: LocalizedText[]
  progress: { year: number; title: LocalizedText; status: ResearchProjectStatus }[]
  pdfUrl: string
  related: string[]
  isPublished: boolean
  approvalStatus: ResearchApprovalStatus
  approvalNote: string
  approvedAt: string | null
  updatedAt: string | null

  static from(project: ResearchProjectHydrated): ResearchProjectResponse {
    const { updatedAt } = project as unknown as { updatedAt?: Date }
    return {
      id: project.id as string,
      slug: project.slug,
      code: project.code ?? '',
      title: pair(project.title),
      status: project.status,
      field: pair(project.field),
      leader: project.leader ?? '',
      hostOrganization: pair(project.hostOrganization),
      startYear: project.startYear ?? null,
      endYear: project.endYear ?? null,
      objective: pair(project.objective),
      contents: (project.contents ?? []).map(pair),
      progress: (project.progress ?? []).map(({ year, title, status }) => ({
        year,
        title: pair(title),
        status
      })),
      pdfUrl: project.pdfUrl ?? '',
      related: project.related ?? [],
      isPublished: project.isPublished,
      approvalStatus: project.approvalStatus,
      approvalNote: project.approvalNote ?? '',
      approvedAt: project.approvedAt ? project.approvedAt.toISOString() : null,
      updatedAt: updatedAt ? updatedAt.toISOString() : null
    }
  }

  /** What visitors see: nothing about the review. */
  static toPublic(project: ResearchProjectHydrated): ResearchProjectResponse {
    return {
      ...ResearchProjectResponse.from(project),
      approvalNote: '',
      approvedAt: null
    }
  }
}
