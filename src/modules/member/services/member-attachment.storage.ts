import { resolve } from 'node:path'
import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { PdfStorage } from '@app/core/storage/pdf-storage'

/**
 * Keeps the files of the applications on disk. They hold personal and business documents, so they
 * have no record in the media library, whose files are public.
 */
@Injectable()
export class MemberAttachmentStorage extends PdfStorage {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super(resolve(config.mediaRoot, 'member-attachments'))
  }
}
