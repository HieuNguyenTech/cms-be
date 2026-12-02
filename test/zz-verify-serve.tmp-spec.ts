// Runs the backend on port 8100 with a throwaway database, for checking the website by hand.
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { AppModule } from '@app/app.module'
import { setupApp } from '@app/app.setup'
import { CacheService } from '@app/core/cache/cache.service'
import { MailService } from '@app/core/mail/mail.service'
import { MemoryCacheService } from './memory-cache.service'
import { MemoryMailService } from './memory-mail.service'

it(
  'serves until stopped',
  async () => {
    const mongo = await MongoMemoryServer.create()
    Object.assign(process.env, {
      MONGODB_URI: mongo.getUri('verify'),
      REDIS_URL: 'redis://unused',
      JWT_SECRET: 'verify-secret-verify-secret-verify-secret',
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'correct-horse-battery',
      MEDIA_ROOT: join(tmpdir(), 'cms-base-verify-media'),
      CORS_ORIGINS: 'http://localhost:3100',
      SMTP_HOST: ''
    })
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CacheService)
      .useClass(MemoryCacheService)
      .overrideProvider(MailService)
      .useValue(new MemoryMailService())
      .compile()
    const app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
    await setupApp(app)
    await app.listen(8100, '127.0.0.1')
    process.stdout.write('READY\n')
    await new Promise(() => {})
  },
  2 ** 31 - 1
)
