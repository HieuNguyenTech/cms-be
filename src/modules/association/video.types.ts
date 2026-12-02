/** What a video is about; the website lets visitors filter by it. */
export const VIDEO_TYPES = ['report', 'event', 'technical', 'training', 'other'] as const
export type VideoType = (typeof VIDEO_TYPES)[number]
