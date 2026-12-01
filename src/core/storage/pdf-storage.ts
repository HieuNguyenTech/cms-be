import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, mkdir, unlink, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { BadRequestException, NotFoundException } from '@nestjs/common'

export interface PdfUpload {
  filename: string
  /** Base64-encoded content. */
  data: string
}

export interface StoredFile {
  originalName: string
  storedName: string
  size: number
}

const PDF_SIGNATURE = Buffer.from('%PDF-')

/** PDF files kept in one folder, under names of their own. Who may read them is up to the caller. */
export class PdfStorage {
  constructor(private readonly root: string) {}

  /** Writes every file or none of them. `maxTotalSize` is in bytes. */
  async save(files: PdfUpload[], maxTotalSize: number): Promise<StoredFile[]> {
    const decoded = files.map(({ filename, data }) => ({
      originalName: basename(filename.replaceAll('\\', '/')),
      content: Buffer.from(data, 'base64')
    }))

    if (decoded.some(({ content }) => !content.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE))) {
      throw new BadRequestException('Attachments must be PDF files')
    }
    if (decoded.reduce((total, { content }) => total + content.length, 0) > maxTotalSize) {
      throw new BadRequestException('Attachments are too large')
    }

    await mkdir(this.root, { recursive: true })
    const saved: StoredFile[] = []
    try {
      for (const { originalName, content } of decoded) {
        const storedName = `${randomUUID()}.pdf`
        await writeFile(join(this.root, storedName), content, { flag: 'wx' })
        saved.push({ originalName, storedName, size: content.length })
      }
    } catch (error) {
      await this.remove(saved)
      throw error
    }
    return saved
  }

  async stream({ storedName }: Pick<StoredFile, 'storedName'>) {
    const path = join(this.root, storedName)
    await access(path).catch(() => {
      throw new NotFoundException('Attachment file not found')
    })
    return createReadStream(path)
  }

  async remove(files: Pick<StoredFile, 'storedName'>[]): Promise<void> {
    await Promise.all(
      files.map(({ storedName }) => unlink(join(this.root, storedName)).catch(() => undefined))
    )
  }
}
