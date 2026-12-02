import { GalleryImageDocument } from '../schemas/gallery-image.schema'

export class GalleryImageResponse {
  id: string
  title: string
  description: string
  imageUrl: string
  order: number

  static from(image: GalleryImageDocument): GalleryImageResponse {
    return {
      id: image.id as string,
      title: image.title ?? '',
      description: image.description ?? '',
      imageUrl: image.imageUrl,
      order: image.order
    }
  }
}
