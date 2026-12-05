import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { getModelToken } from '@nestjs/mongoose'
import { Test } from '@nestjs/testing'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { Model } from 'mongoose'
import { AppModule } from '@app/app.module'
import { setupApp } from '@app/app.setup'
import { CacheService } from '@app/core/cache/cache.service'
import { MailService } from '@app/core/mail/mail.service'
import { Member } from '@app/modules/member/schemas/member.schema'
import { MemoryCacheService } from './memory-cache.service'
import { MemoryMailService } from './memory-mail.service'

const ADMIN = { email: 'admin@example.com', password: 'Correct-horse-battery' }
const STAFF = { email: 'staff@example.com', password: 'Another-long-password' }

describe('Reports (e2e)', () => {
  let mongo: MongoMemoryServer
  let app: NestFastifyApplication

  const call = async (method: 'GET' | 'POST', url: string, token?: string, payload?: object) => {
    const response = await app.inject({
      method,
      url: `/api${url}`,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {}
    })
    return { status: response.statusCode, body: response.json() }
  }

  const login = async (credentials: { email: string; password: string }) =>
    (await call('POST', '/auth/login', undefined, credentials)).body.data.accessToken as string

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    Object.assign(process.env, {
      MONGODB_URI: mongo.getUri('report'),
      REDIS_URL: 'redis://unused',
      JWT_SECRET: 'test-secret-test-secret-test-secret',
      ADMIN_EMAIL: ADMIN.email,
      ADMIN_PASSWORD: ADMIN.password,
      MEDIA_ROOT: join(tmpdir(), 'cms-base-e2e-media')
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

    const base = { applicantType: 'individual', phone: '0900000000' }
    await app.get<Model<Member>>(getModelToken(Member.name)).create([
      {
        ...base,
        name: 'A',
        email: 'a@example.com',
        status: 'approved',
        approvedAt: new Date(),
        field: 'breeding'
      },
      { ...base, name: 'B', email: 'b@example.com', status: 'pending' }
    ])
  }, 600_000)

  afterAll(async () => {
    await app?.close()
    await mongo?.stop()
  })

  it('needs a signed-in user', async () => {
    expect((await call('GET', '/reports/dashboard')).status).toBe(401)
  })

  it('counts the members', async () => {
    const { status, body } = await call('GET', '/reports/dashboard', await login(ADMIN))
    expect(status).toBe(200)
    const { members, contacts, content } = body.data
    expect(members).toMatchObject({ total: 1, pending: 1, newThisMonth: 1, newLastMonth: 0 })
    expect(members.byField).toEqual([{ field: 'breeding', total: 1 }])
    expect(members.applications).toHaveLength(12)
    expect(members.applications[11].total).toBe(2)
    expect(members.recent).toHaveLength(2)
    expect(contacts).toEqual({ new: 0 })
    expect(content.posts).toHaveLength(6)
  })

  it('leaves out what the user may not read', async () => {
    const admin = await login(ADMIN)
    const role = await call('POST', '/roles', admin, {
      name: 'contacts',
      slug: 'contacts',
      permissions: ['contact:read']
    })
    await call('POST', '/users', admin, { ...STAFF, name: 'Staff', roleIds: [role.body.data.id] })
    const { body } = await call('GET', '/reports/dashboard', await login(STAFF))
    expect(body.data).toEqual({
      members: null,
      approvals: null,
      contacts: { new: 0 },
      content: { posts: null, events: null }
    })
  })
})
