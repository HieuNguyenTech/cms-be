import { createReadStream } from 'node:fs'
import { appendFile, mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { paginate } from '@app/common/pagination/paginate'
import { ListQueryDto, Paginated } from '@app/common/pagination/pagination'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { UploadMediaDto } from '../dto/media.dto'
import { StartVideoUploadDto, VideoChunkDto } from '../dto/video-upload.dto'
import { Media, MediaDocument } from '../schemas/media.schema'

@Injectable()
export class MediaService {
  private readonly root: string

  constructor(
    @InjectModel(Media.name) private readonly mediaModel: Model<Media>,
    @Inject(APP_CONFIG) config: AppConfig
  ) {
    this.root = config.mediaRoot
  }

  async upload(dto: UploadMediaDto): Promise<MediaDocument> {
    const content = Buffer.from(dto.data, 'base64')
    if (!content.length) throw new Error('File content must not be empty')
    const folder = (dto.folder ?? '').replaceAll('\\', '/')
    if (isAbsolute(folder) || folder.split('/').some((part) => part === '..')) {
      throw new Error('folder must be a relative path inside MEDIA_ROOT')
    }
    const folderPath = resolve(this.root, folder)
    const rootPath = resolve(this.root)
    const relativeFolder = relative(rootPath, folderPath)
    if (relativeFolder.startsWith('..') || isAbsolute(relativeFolder)) {
      throw new Error('folder must be inside MEDIA_ROOT')
    }
    await mkdir(folderPath, { recursive: true })
    const storedName = `${randomUUID()}${extname(basename(dto.filename)).toLowerCase()}`
    const path = join(folderPath, storedName)
    await writeFile(path, content, { flag: 'wx' })
    try {
      return await this.mediaModel.create({
        originalName: basename(dto.filename),
        storedName,
        mimeType: dto.mimeType,
        size: content.length,
        path,
        folder: relativeFolder
      })
    } catch (error) {
      await unlink(path).catch(() => undefined)
      throw error
    }
  }

  private uploadPaths(id: string) {
    if (!/^[a-f\d-]{36}$/.test(id)) throw new NotFoundException('Upload not found')
    const dir = join(resolve(this.root), '.uploads')
    return { dir, part: join(dir, `${id}.part`), meta: join(dir, `${id}.json`) }
  }

  /** Opens an upload of a big file, which then arrives in chunks. Returns the upload id. */
  async startVideoUpload(dto: StartVideoUploadDto): Promise<string> {
    const id = randomUUID()
    const { dir, part, meta } = this.uploadPaths(id)
    await mkdir(dir, { recursive: true })
    await writeFile(part, '', { flag: 'wx' })
    await writeFile(meta, JSON.stringify({ filename: basename(dto.filename), mimeType: dto.mimeType, size: dto.size }))
    return id
  }

  /** Adds the next chunk; returns the size received so far. */
  async appendVideoChunk(id: string, dto: VideoChunkDto): Promise<number> {
    const { part, meta } = this.uploadPaths(id)
    const declared = (await readFile(meta, 'utf8').then(JSON.parse, () => null)) as { size: number } | null
    if (!declared) throw new NotFoundException('Upload not found')
    const received = (await stat(part)).size
    if (dto.offset !== received) throw new ConflictException(`Expected the chunk at ${received}`)
    const chunk = Buffer.from(dto.data, 'base64')
    if (!chunk.length || received + chunk.length > declared.size) {
      throw new BadRequestException('The chunk does not fit the size of the file')
    }
    await appendFile(part, chunk)
    return received + chunk.length
  }

  /** Closes the upload once every byte is there, and puts the file in the media library. */
  async finishVideoUpload(id: string, folder = 'videos'): Promise<MediaDocument> {
    const { part, meta } = this.uploadPaths(id)
    const info = (await readFile(meta, 'utf8').then(JSON.parse, () => null)) as {
      filename: string
      mimeType: string
      size: number
    } | null
    if (!info) throw new NotFoundException('Upload not found')
    if ((await stat(part)).size !== info.size) throw new BadRequestException('The file is not complete')
    const folderPath = resolve(this.root, folder)
    await mkdir(folderPath, { recursive: true })
    const storedName = `${randomUUID()}${extname(info.filename).toLowerCase()}`
    const path = join(folderPath, storedName)
    await rename(part, path)
    await unlink(meta).catch(() => undefined)
    try {
      return await this.mediaModel.create({
        originalName: info.filename,
        storedName,
        mimeType: info.mimeType,
        size: info.size,
        path,
        folder: relative(resolve(this.root), folderPath)
      })
    } catch (error) {
      await unlink(path).catch(() => undefined)
      throw error
    }
  }

  /** Newest first. */
  findPage(query: ListQueryDto): Promise<Paginated<MediaDocument>> {
    return paginate(this.mediaModel, query, {
      searchFields: ['originalName', 'folder'],
      sort: { createdAt: -1 }
    })
  }

  async findById(id: string): Promise<MediaDocument> {
    const media = await this.mediaModel.findById(id).exec()
    if (!media) throw new NotFoundException('Media not found')
    return media
  }

  async remove(id: string): Promise<void> {
    const media = await this.findById(id)
    await unlink(media.path).catch(() => undefined)
    await media.deleteOne()
  }

  /** Removes a media record when a stored media URL is referenced by another module. */
  async removeByUrl(url: string): Promise<void> {
    const match = url.match(/(?:^|\/)media\/([a-f\d]{24})\/file(?:$|[?#])/i)
    if (!match) return
    const media = await this.mediaModel.findById(match[1]).exec()
    if (!media) return
    await unlink(media.path).catch(() => undefined)
    await media.deleteOne()
  }

  stream(media: MediaDocument, range?: { start: number; end: number }) {
    return createReadStream(media.path, range)
  }
}
