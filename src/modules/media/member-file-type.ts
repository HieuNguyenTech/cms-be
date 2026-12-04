export const MEMBER_UPLOAD_LIMIT = 5 * 1024 * 1024

const startsWith = (content: Buffer, bytes: string, at = 0) =>
  content.subarray(at, at + bytes.length).equals(Buffer.from(bytes, 'latin1'))

/** Images and PDF only, told by the content: what a client says about its file is not trusted. */
export function detectMemberFile(content: Buffer): { mimeType: string; extension: string } | null {
  if (startsWith(content, '\x89PNG\r\n\x1a\n')) return { mimeType: 'image/png', extension: '.png' }
  if (startsWith(content, '\xff\xd8\xff')) return { mimeType: 'image/jpeg', extension: '.jpg' }
  if (startsWith(content, 'GIF87a') || startsWith(content, 'GIF89a')) {
    return { mimeType: 'image/gif', extension: '.gif' }
  }
  if (startsWith(content, 'RIFF') && startsWith(content, 'WEBP', 8)) {
    return { mimeType: 'image/webp', extension: '.webp' }
  }
  if (startsWith(content, '%PDF-')) return { mimeType: 'application/pdf', extension: '.pdf' }
  return null
}
