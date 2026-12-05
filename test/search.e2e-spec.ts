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

describe('Search (e2e)', () => {
  let mongo: MongoMemoryServer
  let app: NestFastifyApplication

  const call = async (method: 'GET' | 'POST', url: string, token?: string, payload?: object) => {
    const response = await app.inject({
      method,
      url: `/api${url}`,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {}
    })
    return { status: response.statusCode, body: response.body ? response.json() : null }
  }

  const login = async (credentials: { email: string; password: string }) =>
    (await call('POST', '/auth/login', undefined, credentials)).body.data.accessToken as string

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    Object.assign(process.env, {
      MONGODB_URI: mongo.getUri('search'),
      REDIS_URL: 'redis://unused',
      JWT_SECRET: 'test-secret-test-secret-test-secret',
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      MEDIA_ROOT: join(tmpdir(), 'cms-base-e2e-search')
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

  const record = (term: string) => call('POST', '/search/terms', undefined, { term })
  const popular = async () => (await call('GET', '/search/popular')).body.data

  it('finds documents and publications with or without accents, a page at a time', async () => {
    const token = await login(ADMIN)
    for (const title of ['Luật Trồng trọt', 'Nghị định về giống lúa', 'Thông tư khác']) {
      expect((await call('POST', '/legal/documents', token, { title })).status).toBe(201)
    }
    const found = await call('GET', '/legal/documents/search?search=trong%20trot')
    expect(found.status).toBe(200)
    expect(found.body.meta.total).toBe(1)
    expect(found.body.data[0].title).toBe('Luật Trồng trọt')
    expect((await call('GET', '/legal/documents/search?limit=2')).body.meta.total).toBe(3)
    for (const path of [
      '/research/projects/search?search=lua',
      '/association/publications/search?search=lua'
    ]) {
      expect((await call('GET', path)).body.meta.total).toBe(0)
    }
  })

  it('offers a text as popular once searched often, and only one the content has', async () => {
    await record('Trồng trọt')
    await record('trong trot')
    expect(await popular()).toEqual([])
    await record('trồng  trọt')
    for (let n = 0; n < 3; n++) expect((await record('quảng cáo bậy')).status).toBe(204)
    expect(await popular()).toEqual(['trồng trọt'])
    expect((await record('a')).status).toBe(400)
  })
})
