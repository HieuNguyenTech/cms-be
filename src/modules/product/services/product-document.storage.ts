import { resolve } from 'node:path'
import { Inject, Injectable } from '@nestjs/common'
import { APP_CONFIG, AppConfig } from '@app/config/app-config'
import { PdfStorage } from '@app/core/storage/pdf-storage'

/** Decision files. Kept out of the media library: they are public only once the product is. */
@Injectable()
export class ProductDocumentStorage extends PdfStorage {
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    super(resolve(config.mediaRoot, 'variety-documents'))
  }
}
