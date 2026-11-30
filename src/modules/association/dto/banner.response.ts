import { BannerDocument } from '../schemas/banner.schema'

export class BannerResponse {
  id: string
  imageUrl: string
  order: number

  static from(banner: BannerDocument): BannerResponse {
    return { id: banner.id as string, imageUrl: banner.imageUrl, order: banner.order }
  }
}
