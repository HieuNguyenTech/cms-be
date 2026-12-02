import { VideoType } from '../video.types'
import { VideoDocument } from '../schemas/video.schema'

export class VideoResponse {
  id: string
  title: string
  description: string
  type: VideoType
  duration: string
  videoUrl: string
  order: number

  static from(video: VideoDocument): VideoResponse {
    return {
      id: video.id as string,
      title: video.title,
      description: video.description ?? '',
      type: video.type ?? 'report',
      duration: video.duration ?? '',
      videoUrl: video.videoUrl,
      order: video.order
    }
  }
}
