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

const ADMIN = { email: 'admin@example.com', password: 'Correct-horse-battery' }

describe('Newsletter (e2e)', () => {
  let mongo: MongoMemoryServer
  let app: NestFastifyApplication

  const call = async (method: 'GET' | 'POST' | 'DELETE', url: string, token?: string, payload?: object) => {
    const response = await app.inject({
      method,
      url: `/api${url}`,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {}
    })
    return { status: response.statusCode, body: response.body ? response.json() : null }
  }

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    Object.assign(process.env, {
      MONGODB_URI: mongo.getUri('newsletter'),
      REDIS_URL: 'redis://unused',
      JWT_SECRET: 'test-secret-test-secret-test-secret',
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      MEDIA_ROOT: join(tmpdir(), 'cms-base-e2e-newsletter')
    })
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CacheService)
      .useClass(MemoryCacheService)
      .overrideProvider(MailService)
      .useValue(new MemoryMailService())
      .compile()
    app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
    await setupApp(app)
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
  })

  afterAll(async () => {
    await app?.close()
    await mongo?.stop()
  })

  it('stores an address once and shows the list to administrators only', async () => {
    for (const email of ['Reader@Example.com', ' reader@example.com ']) {
      const sent = await call('POST', '/contacts/newsletter', undefined, { email })
      expect(sent.status).toBe(200)
      expect(sent.body.data).toEqual({ email: 'reader@example.com' })
    }
    expect((await call('POST', '/contacts/newsletter', undefined, { email: 'no' })).status).toBe(400)
    expect((await call('GET', '/contacts/newsletter')).status).toBe(401)

    const token = (await call('POST', '/auth/login', undefined, ADMIN)).body.data.accessToken as string
    const list = await call('GET', '/contacts/newsletter', token)
    expect(list.body.meta.total).toBe(1)
    const { id } = list.body.data[0]
    expect((await call('DELETE', `/contacts/newsletter/${id}`, token)).status).toBe(200)
    expect((await call('GET', '/contacts/newsletter', token)).body.meta.total).toBe(0)
  })
})
