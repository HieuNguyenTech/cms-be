import type { ReadStream } from 'node:fs'
import type { FastifyReply } from 'fastify'

/** Sends a stored PDF as a download. */
export function sendPdf(reply: FastifyReply, originalName: string, stream: ReadStream): FastifyReply {
  // A header only takes ASCII: the name is encoded, as it is often Vietnamese.
  const filename = encodeURIComponent(originalName).replaceAll("'", '%27')
  return reply
    .code(200)
    .type('application/pdf')
    .header('Cache-Control', 'private, no-store')
    .header('Content-Disposition', `attachment; filename*=UTF-8''${filename}`)
    .send(stream)
}
