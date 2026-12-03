import { LegalDocumentHydrated } from '../schemas/legal-document.schema'
import { LegalDocumentStatus, LegalDocumentType } from '../legal.types'

export class LegalDocumentResponse {
  id: string
  slug: string
  title: string
  number: string
  type: LegalDocumentType
  status: LegalDocumentStatus
  issuer: string
  issuedDate: string | null
  effectiveDate: string | null
  scope: string
  outline: { label: string; title: string }[]
  pdfUrl: string
  wordUrl: string
  related: string[]
  references: { title: string; url: string }[]

  static from(document: LegalDocumentHydrated): LegalDocumentResponse {
    return {
      id: document.id as string,
      slug: document.slug,
      title: document.title,
      number: document.number ?? '',
      type: document.type,
      status: document.status,
      issuer: document.issuer ?? '',
      issuedDate: document.issuedDate ?? null,
      effectiveDate: document.effectiveDate ?? null,
      scope: document.scope ?? '',
      outline: (document.outline ?? []).map(({ label, title }) => ({ label: label ?? '', title })),
      pdfUrl: document.pdfUrl ?? '',
      wordUrl: document.wordUrl ?? '',
      related: document.related ?? [],
      references: (document.references ?? []).map(({ title, url }) => ({ title, url }))
    }
  }
}
