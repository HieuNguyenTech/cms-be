import { LogoDocument } from '../schemas/logo.schema'

export class LogoResponse {
  id: string
  name: string
  imageUrl: string
  linkUrl: string | null
  order: number

  static from(logo: LogoDocument): LogoResponse {
    return {
      id: logo.id as string,
      name: logo.name,
      imageUrl: logo.imageUrl,
      linkUrl: logo.linkUrl ?? null,
      order: logo.order
    }
  }
}
