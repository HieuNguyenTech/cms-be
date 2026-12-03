/** What kind of document it is; the website lets visitors filter by it. */
export const LEGAL_DOCUMENT_TYPES = ['law', 'decree', 'circular', 'decision', 'resolution', 'other'] as const
export type LegalDocumentType = (typeof LEGAL_DOCUMENT_TYPES)[number]

export const LEGAL_DOCUMENT_STATUSES = ['effective', 'pending', 'expired'] as const
export type LegalDocumentStatus = (typeof LEGAL_DOCUMENT_STATUSES)[number]

/** A date is kept as `YYYY-MM-DD`, so no time zone can move it to another day. */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
