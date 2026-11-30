import { MediaDocument } from '../schemas/media.schema'

export class MediaResponse {
  id: string
  originalName: string
  mimeType: string
  size: number
  url: string
  createdAt: Date

  static from(media: MediaDocument): MediaResponse {
    return {
      id: media.id,
      originalName: media.originalName,
      mimeType: media.mimeType,
      size: media.size,
      url: `/media/${media.id}/file`,
      createdAt: media.createdAt
    }
  }
}
