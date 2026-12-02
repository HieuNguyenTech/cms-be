/** What kind of publication it is; the website lets visitors filter by it. */
export const PUBLICATION_KINDS = ['yearbook', 'report', 'conference', 'technical', 'reference', 'special'] as const
export type PublicationKind = (typeof PUBLICATION_KINDS)[number]
