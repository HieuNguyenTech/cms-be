import { PublicationDocument } from '../schemas/publication.schema'
import { PublicationKind } from '../publication.types'

export class PublicationResponse {
  id: string
  slug: string
  title: string
  kind: PublicationKind
  year: number | null
  pageCount: number | null
  description: string
  about: string
  coverUrl: string
  pdfUrl: string
  stats: { value: string; label: string }[]
  chapters: { title: string; page: number }[]
  excerpts: { label: string; text: string }[]
  related: string[]
  order: number

  static from(publication: PublicationDocument): PublicationResponse {
    return {
      id: publication.id as string,
      slug: publication.slug,
      title: publication.title,
      kind: publication.kind,
      year: publication.year ?? null,
      pageCount: publication.pageCount ?? null,
      description: publication.description ?? '',
      about: publication.about ?? '',
      coverUrl: publication.coverUrl ?? '',
      pdfUrl: publication.pdfUrl ?? '',
      stats: (publication.stats ?? []).map(({ value, label }) => ({ value, label })),
      chapters: (publication.chapters ?? []).map(({ title, page }) => ({ title, page })),
      excerpts: (publication.excerpts ?? []).map(({ label, text }) => ({ label: label ?? '', text })),
      related: publication.related ?? [],
      order: publication.order
    }
  }
}
