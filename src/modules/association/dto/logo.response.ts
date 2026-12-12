import { LogoDocument, LogoKind } from '../schemas/logo.schema'

export class LogoResponse {
  id: string
  name: string
  imageUrl: string
  linkUrl: string | null
  order: number
  kind: LogoKind

  static from(logo: LogoDocument): LogoResponse {
    return {
      id: logo.id as string,
      name: logo.name,
      imageUrl: logo.imageUrl,
      linkUrl: logo.linkUrl ?? null,
      order: logo.order,
      kind: logo.kind ?? 'carousel'
    }
  }
}
