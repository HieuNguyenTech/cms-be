import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { getModelToken } from '@nestjs/mongoose'
import { Test } from '@nestjs/testing'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { Model } from 'mongoose'
import { io } from 'socket.io-client'
import { AppModule } from '@app/app.module'
import { setupApp } from '@app/app.setup'
import { CacheService } from '@app/core/cache/cache.service'
import { MailService } from '@app/core/mail/mail.service'
import { BranchService } from '@app/modules/member/services/branch.service'
import { MemoryCacheService } from './memory-cache.service'
import { MemoryMailService } from './memory-mail.service'

const ADMIN = { email: 'admin@example.com', password: 'Correct-horse-battery' }
const STAFF = { email: 'staff@example.com', password: 'Another-long-password' }

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

describe('API (e2e)', () => {
  let mongo: MongoMemoryServer
  let app: NestFastifyApplication
  let adminToken: string
  let mail: MemoryMailService

  const call = async (method: Method, url: string, token?: string, body?: object) => {
    const response = await app.inject({
      method,
      url: url.startsWith('/api/') ? url : `/api${url}`,
      payload: body,
      headers: token ? { authorization: `Bearer ${token}` } : {}
    })
    return { status: response.statusCode, body: response.json() }
  }

  const login = async (credentials: { email: string; password: string }) => {
    const { status, body } = await call('POST', '/api/auth/login', undefined, credentials)
    expect(status).toBe(200)
    return body.data as { accessToken: string; refreshToken: string }
  }

  const createRole = async (slug: string, permissions: string[]) => {
    const { status, body } = await call('POST', '/roles', adminToken, { name: slug, slug, permissions })
    expect(status).toBe(201)
    return body.data.id as string
  }

  const createStaff = async (roleIds: string[]) => {
    const dto = { ...STAFF, name: 'Staff', roleIds }
    const { status, body } = await call('POST', '/users', adminToken, dto)
    expect(status).toBe(201)
    return body.data.id as string
  }

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
  }, 600_000) // the first run downloads the MongoDB binary

  afterAll(async () => {
    await mongo?.stop()
  })

  // A fresh app and database for every test.
  beforeEach(async () => {
    Object.assign(process.env, {
      MONGODB_URI: mongo.getUri(`test-${Date.now()}`),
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
      .useValue((mail = new MemoryMailService()))
      .compile()

    app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter())
    await setupApp(app)
    await app.init()
    await app.getHttpAdapter().getInstance().ready()
    adminToken = (await login(ADMIN)).accessToken
  })

  afterEach(async () => {
    await app?.close()
  })

  describe('authentication', () => {
    it('keeps health public and everything else closed', async () => {
      expect((await call('GET', '/health')).status).toBe(200)
      expect((await call('GET', '/users')).status).toBe(401)
      expect((await call('GET', '/auth/me', 'not-a-token')).status).toBe(401)
    })

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const wrong = await call('POST', '/auth/login', undefined, { ...ADMIN, password: 'wrong' })
      const unknown = await call('POST', '/auth/login', undefined, { ...STAFF })
      expect(wrong).toEqual(unknown)
      expect(wrong.status).toBe(401)
    })

    it('never returns password hashes', async () => {
      const { body } = await call('GET', '/users', adminToken)
      expect(body.meta.total).toBe(1)
      expect(Object.keys(body.data[0]).sort()).toEqual(['disabled', 'email', 'id', 'name', 'roleIds'])
    })

    it('accepts a refresh token only once', async () => {
      const { refreshToken } = await login(ADMIN)
      const results = await Promise.all([
        call('POST', '/auth/refresh', undefined, { refreshToken }),
        call('POST', '/auth/refresh', undefined, { refreshToken })
      ])
      expect(results.map((r) => r.status).sort()).toEqual([200, 401])
    })

    it('ends both tokens on logout', async () => {
      const { accessToken, refreshToken } = await login(ADMIN)
      expect((await call('POST', '/auth/logout', accessToken)).status).toBe(200)
      expect((await call('GET', '/auth/me', accessToken)).status).toBe(401)
      expect((await call('POST', '/auth/refresh', undefined, { refreshToken })).status).toBe(401)
    })

    it('signs out every session after a password change', async () => {
      const other = await login(ADMIN)
      const change = await call('PUT', '/auth/password', adminToken, {
        currentPassword: ADMIN.password,
        newPassword: 'A-brand-new-password'
      })
      expect(change.status).toBe(200)
      expect((await call('GET', '/auth/me', other.accessToken)).status).toBe(401)
      const refresh = await call('POST', '/auth/refresh', undefined, { refreshToken: other.refreshToken })
      expect(refresh.status).toBe(401)
    })

    it('lets users change their own name and phone, and nothing else', async () => {
      const changed = await call('PATCH', '/auth/me', adminToken, {
        name: ' New Name ',
        phone: '0912 345 678'
      })
      expect(changed.status).toBe(200)
      const me = (await call('GET', '/auth/me', adminToken)).body.data
      expect(me).toMatchObject({ name: 'New Name', phone: '0912 345 678', email: ADMIN.email })
      expect((await call('PATCH', '/auth/me', adminToken, { email: 'x@example.com' })).status).toBe(400)
      expect((await call('PATCH', '/auth/me', adminToken, { phone: 'abc' })).status).toBe(400)
      expect((await call('PATCH', '/auth/me', undefined, { name: 'x' })).status).toBe(401)
    })

    it('resets a forgotten password through a mailed link that works once', async () => {
      const ask = (email: string) => call('POST', '/auth/forgot-password', undefined, { email })
      expect((await ask('nobody@example.com')).status).toBe(200)
      expect((await ask(ADMIN.email)).status).toBe(200)
      await new Promise((resolve) => setTimeout(resolve, 200))
      expect(mail.sent.map((message) => message.to)).toEqual([ADMIN.email])

      const token = /token=([A-Za-z0-9_-]+)/.exec(mail.sent[0].text)![1]
      const reset = (newPassword: string) =>
        call('POST', '/auth/reset-password', undefined, { token, newPassword })
      expect((await reset('weak')).status).toBe(400)
      expect((await reset('A-brand-new-password')).status).toBe(200)
      expect((await reset('Another-new-password')).status).toBe(400)
      expect((await call('GET', '/auth/me', adminToken)).status).toBe(401)
      await login({ email: ADMIN.email, password: 'A-brand-new-password' })
    })

    it('blocks a disabled user at once', async () => {
      const id = await createStaff([])
      const staff = await login(STAFF)
      expect((await call('PATCH', `/users/${id}`, adminToken, { disabled: true })).status).toBe(200)
      expect((await call('GET', '/auth/me', staff.accessToken)).status).toBe(401)
      expect((await call('POST', '/auth/login', undefined, STAFF)).status).toBe(401)
    })
  })

  describe('association', () => {
    it('lets anyone read banners in display order, but not write them', async () => {
      const banner = { imageUrl: 'https://example.com/a.jpg', order: 2 }
      expect((await call('POST', '/association/banners', undefined, banner)).status).toBe(401)
      expect((await call('POST', '/association/banners', adminToken, banner)).status).toBe(201)
      const second = await call('POST', '/association/banners', adminToken, { ...banner, order: 5 })
      const patched = await call('PATCH', `/association/banners/${second.body.data.id}`, adminToken, {
        order: 1
      })
      expect(patched.body.data.imageUrl).toBe(banner.imageUrl)

      const { status, body } = await call('GET', '/association/banners')
      expect(status).toBe(200)
      expect(body.data.map((b: { order: number }) => b.order)).toEqual([1, 2])
    })

    it('keeps the text and buttons of a banner', async () => {
      const both = (vi: string, en: string) => ({ vi, en })
      const content = {
        label: both('Nhãn', 'Label'),
        title: both('Tiêu đề', ''),
        description: both('', ''),
        primaryButton: { text: both('Xem', 'View'), url: both('/tra-cuu', 'https://example.com') },
        secondaryButton: { text: both('', ''), url: both('', '') }
      }
      const banner = { imageUrl: 'https://example.com/a.jpg', ...content }
      const created = await call('POST', '/association/banners', adminToken, banner)
      expect(created.body.data).toMatchObject(content)

      const url = `/association/banners/${created.body.data.id}`
      const moved = await call('PATCH', url, adminToken, { order: 3 })
      expect(moved.body.data).toMatchObject(content)

      const unsafe = { text: both('Xem', ''), url: both('javascript:alert(1)', '') }
      const refused = await call('PATCH', url, adminToken, { primaryButton: unsafe })
      expect(refused.status).toBe(400)
    })

    it('starts the introduction menu with the fixed parent and no pages', async () => {
      const { status, body } = await call('GET', '/association/introduction')
      expect(status).toBe(200)
      expect(body.data).toEqual({ slug: { vi: 'gioi-thieu', en: 'about' }, categories: [] })
    })

    it('saves the content of a fixed page and shows it to anyone', async () => {
      const url = '/association/pages/members.benefits'
      const empty = { vi: '', en: '' }
      const blank = { description: empty, coverImageUrl: '', coverCaption: empty, content: empty }
      const unwritten = await call('GET', url)
      expect(unwritten.status).toBe(200)
      expect(unwritten.body.data).toEqual({ key: 'members.benefits', ...blank, updatedAt: null })

      const page = { ...blank, content: { vi: 'Quyền lợi', en: 'Benefits' } }
      expect((await call('PUT', url, undefined, page)).status).toBe(401)
      expect((await call('PUT', url, adminToken, page)).status).toBe(200)
      const replaced = { ...page, description: { vi: 'Mô tả', en: 'Summary' } }
      expect((await call('PUT', url, adminToken, replaced)).status).toBe(200)
      expect((await call('GET', url)).body.data).toEqual({
        key: 'members.benefits',
        ...replaced,
        updatedAt: expect.any(String)
      })

      for (const invalid of [
        { content: page.content },
        { ...page, content: { vi: 'Chỉ tiếng Việt' } },
        { ...page, coverImageUrl: 'javascript:alert(1)' }
      ]) {
        expect((await call('PUT', url, adminToken, invalid)).status).toBe(400)
      }
      const unknown = '/association/pages/members.unknown'
      expect((await call('GET', unknown)).status).toBe(404)
      expect((await call('PUT', unknown, adminToken, page)).status).toBe(404)
    })

    it('manages introduction categories', async () => {
      const url = '/association/introduction-categories'
      const category = {
        name: { vi: 'Giải thưởng', en: 'Awards' },
        slug: { vi: 'giai-thuong', en: 'awards' }
      }
      const created = await call('POST', url, adminToken, category)
      expect(created.status).toBe(201)
      const id = created.body.data.id as string

      expect((await call('POST', url, adminToken, category)).status).toBe(409)
      const other = { ...category, slug: { vi: 'lich-su', en: 'history' } }
      expect((await call('POST', url, adminToken, other)).status).toBe(201)
      const taken = { slug: { vi: 'moi', en: 'history' } }
      expect((await call('PATCH', `${url}/${id}`, adminToken, taken)).status).toBe(409)
      for (const invalid of [
        { name: null },
        { name: { vi: 'Chỉ tiếng Việt' } },
        { slug: { vi: 'Có Dấu', en: 'ok' } }
      ]) {
        expect((await call('PATCH', `${url}/${id}`, adminToken, invalid)).status).toBe(400)
      }

      const content = { vi: 'Nội dung', en: 'Content' }
      const updated = await call('PATCH', `${url}/${id}`, adminToken, { content })
      const empty = { vi: '', en: '' }
      expect(updated.body.data).toEqual({
        id,
        ...category,
        content,
        description: empty,
        coverImageUrl: '',
        coverCaption: empty,
        order: 0,
        updatedAt: expect.any(String)
      })

      const details = {
        description: { vi: 'Mô tả', en: 'Summary' },
        coverImageUrl: 'https://example.com/cover.jpg',
        coverCaption: { vi: 'Chú thích', en: 'Caption' }
      }
      const described = await call('PATCH', `${url}/${id}`, adminToken, details)
      expect(described.body.data).toMatchObject(details)
      const moved = await call('PATCH', `${url}/${id}`, adminToken, { order: 3 })
      expect(moved.body.data.updatedAt).toBe(described.body.data.updatedAt)
      for (const invalid of [
        { description: { vi: 'a'.repeat(501), en: '' } },
        { coverImageUrl: 'javascript:alert(1)' },
        { coverImageUrl: null }
      ]) {
        expect((await call('PATCH', `${url}/${id}`, adminToken, invalid)).status).toBe(400)
      }
      const cleared = await call('PATCH', `${url}/${id}`, adminToken, { coverImageUrl: '' })
      expect(cleared.body.data.coverImageUrl).toBe('')

      expect((await call('DELETE', `${url}/${id}`, adminToken)).status).toBe(200)
      expect((await call('GET', `${url}/${id}`)).status).toBe(404)
    })
  })

  describe('blog', () => {
    const createCategory = async () => {
      const category = { name: { vi: 'Tin tức', en: 'News' }, slug: { vi: 'tin-tuc', en: 'news' } }
      const { status, body } = await call('POST', '/blog/categories', adminToken, category)
      expect(status).toBe(201)
      return body.data.id as string
    }

    const post = (categoryId: string, slug: string) => ({
      categoryId,
      status: 'published',
      title: { vi: 'Bài viết', en: 'Post' },
      slug: { vi: `${slug}-vi`, en: `${slug}-en` }
    })

    it('manages posts in two languages', async () => {
      const categoryId = await createCategory()
      expect((await call('POST', '/blog/posts', undefined, post(categoryId, 'a'))).status).toBe(401)
      const first = await call('POST', '/blog/posts', adminToken, post(categoryId, 'a'))
      expect(first.status).toBe(201)
      const firstId = first.body.data.id as string

      const details = {
        description: { vi: 'Mô tả', en: 'Summary' },
        content: { vi: 'Nội dung', en: 'Content' },
        tags: { vi: ['sự kiện'], en: ['event'] },
        coverImageUrl: 'https://example.com/cover.jpg',
        featuredImageUrl: 'https://example.com/featured.jpg',
        relatedPostIds: [firstId],
        seoImageUrl: 'https://example.com/seo.jpg',
        seoTitle: { vi: 'Tiêu đề SEO', en: 'SEO title' },
        seoDescription: { vi: 'Mô tả SEO', en: 'SEO description' },
        seoKeywords: { vi: ['từ khóa'], en: ['keyword'] }
      }
      const second = await call('POST', '/blog/posts', adminToken, { ...post(categoryId, 'b'), ...details })
      expect(second.status).toBe(201)
      expect(second.body.data).toMatchObject({
        ...post(categoryId, 'b'),
        ...details,
        category: { id: categoryId },
        relatedPosts: [{ id: firstId }]
      })
      const secondId = second.body.data.id as string
      const url = `/blog/posts/${secondId}`

      const bySlug = await call('GET', '/blog/posts/by-slug/en/b-en')
      expect(bySlug.body.data).toEqual(second.body.data)
      expect((await call('GET', '/blog/posts/by-slug/vi/b-en')).status).toBe(404)
      expect((await call('GET', '/blog/posts/by-slug/fr/b-en')).status).toBe(400)

      const list = await call('GET', `/blog/posts?categoryId=${categoryId}&tag=event`)
      expect(list.body.meta.total).toBe(1)
      expect(list.body.data[0]).not.toHaveProperty('content')

      const title = { vi: 'Mới', en: 'New' }
      const renamed = await call('PATCH', url, adminToken, { title })
      expect(renamed.body.data).toMatchObject({ ...details, title })

      expect((await call('POST', '/blog/posts', adminToken, post(categoryId, 'a'))).status).toBe(409)
      const unknownId = '0'.repeat(24)
      for (const invalid of [
        { categoryId: unknownId },
        { relatedPostIds: [unknownId] },
        { relatedPostIds: [secondId] },
        { title: { vi: 'Chỉ tiếng Việt' } },
        { tags: { vi: [''], en: [] } },
        { coverImageUrl: 'javascript:alert(1)' },
        { seoKeywords: null }
      ]) {
        expect((await call('PATCH', url, adminToken, invalid)).status).toBe(400)
      }

      expect((await call('DELETE', `/blog/categories/${categoryId}`, adminToken)).status).toBe(409)
      expect((await call('DELETE', `/blog/posts/${firstId}`, adminToken)).status).toBe(200)
      expect((await call('GET', url)).body.data.relatedPostIds).toEqual([])
      expect((await call('DELETE', url, adminToken)).status).toBe(200)
      expect((await call('DELETE', `/blog/categories/${categoryId}`, adminToken)).status).toBe(200)
    })

    it('hides drafts from visitors', async () => {
      const categoryId = await createCategory()
      const fields = { ...post(categoryId, 'a'), status: undefined }
      const draft = await call('POST', '/blog/posts', adminToken, fields)
      expect(draft.body.data.status).toBe('draft')
      const draftId = draft.body.data.id as string
      const dto = { ...post(categoryId, 'b'), relatedPostIds: [draftId] }
      const published = await call('POST', '/blog/posts', adminToken, dto)
      const publicUrl = `/blog/posts/${published.body.data.id}`

      expect((await call('GET', `/blog/posts/${draftId}`)).status).toBe(404)
      expect((await call('GET', '/blog/posts/by-slug/vi/a-vi')).status).toBe(404)
      expect((await call('GET', '/blog/posts')).body.meta.total).toBe(1)
      expect((await call('GET', '/blog/posts?status=draft')).status).toBe(400)
      const hidden = { relatedPostIds: [], relatedPosts: [] }
      expect((await call('GET', publicUrl)).body.data).toMatchObject(hidden)

      const manageUrl = '/blog/manage/posts'
      expect((await call('GET', manageUrl)).status).toBe(401)
      await createStaff([])
      const { accessToken } = await login(STAFF)
      expect((await call('GET', manageUrl, accessToken)).status).toBe(403)
      expect((await call('GET', manageUrl, adminToken)).body.meta.total).toBe(2)
      expect((await call('GET', `${manageUrl}?status=draft`, adminToken)).body.meta.total).toBe(1)
      const managed = await call('GET', `${manageUrl}/${published.body.data.id}`, adminToken)
      expect(managed.body.data.relatedPostIds).toEqual([draftId])

      const url = `/blog/posts/${draftId}`
      expect((await call('PATCH', url, adminToken, { status: 'hidden' })).status).toBe(400)
      expect((await call('PATCH', url, adminToken, { status: 'published' })).status).toBe(200)
      expect((await call('GET', url)).status).toBe(200)
      expect((await call('GET', publicUrl)).body.data.relatedPostIds).toEqual([draftId])
    })

    it('keeps an uploaded image while a post still uses it', async () => {
      const categoryId = await createCategory()
      const file = { filename: 'a.png', mimeType: 'image/png', data: 'aGVsbG8=' }
      const media = (await call('POST', '/media', adminToken, file)).body.data
      const imageUrl = `http://localhost/api${media.url}`
      const created = await call('POST', '/blog/posts', adminToken, {
        ...post(categoryId, 'a'),
        coverImageUrl: imageUrl,
        seoImageUrl: imageUrl
      })
      const url = `/blog/posts/${created.body.data.id}`
      const count = async () => (await call('GET', '/media', adminToken)).body.data.length

      await call('PATCH', url, adminToken, { coverImageUrl: '' })
      expect(await count()).toBe(1)
      await call('PATCH', url, adminToken, { seoImageUrl: '' })
      expect(await count()).toBe(0)
    })
  })

  describe('uploads', () => {
    it('accepts a body above the default 1 MB limit, only on the upload route', async () => {
      const body = { data: 'A'.repeat(2 * 1024 * 1024) }
      // 401: the body was read, and only then refused for the missing login.
      expect((await call('POST', '/media', undefined, body)).status).toBe(401)
      expect((await call('POST', '/contacts', undefined, body)).status).toBe(413)
    })
  })

  describe('events', () => {
    const text = (value: string) => ({ vi: value, en: value })

    const eventFields = () => ({
      status: 'published',
      title: text('Seed quality'),
      slug: text('seed-quality'),
      startAt: '2099-12-05T08:30:00+07:00',
      endAt: '2099-12-05T11:30:00+07:00',
      venue: text('Hall A, floor 2'),
      agenda: [{ time: '08:00', title: text('Welcome') }],
      registrationEnabled: true
    })

    const createEvent = async (fields: object = {}) => {
      const dto = { ...eventFields(), ...fields }
      const { status, body } = await call('POST', '/events', adminToken, dto)
      expect(status).toBe(201)
      return { id: body.data.id as string }
    }

    const person = (email: string, attendees = 1) => ({
      name: 'Ann',
      organization: 'Seed Co',
      email,
      attendees
    })

    const register = (id: string, body: object) =>
      call('POST', `/events/${id}/registrations`, undefined, body)

    it('requires the main fields of a new event', async () => {
      await createEvent()
      const dto = { ...eventFields(), slug: text('other') }
      for (const field of ['title', 'slug', 'startAt', 'endAt']) {
        const incomplete = { ...dto, [field]: undefined }
        expect((await call('POST', '/events', adminToken, incomplete)).status).toBe(400)
      }
      const broken = { ...dto, agenda: [null] }
      expect((await call('POST', '/events', adminToken, broken)).status).toBe(400)
    })

    it('shows published events only, filtered by period', async () => {
      const { id } = await createEvent({ status: 'draft' })
      expect((await call('GET', `/events/${id}`)).status).toBe(404)
      expect((await call('GET', '/events')).body.meta.total).toBe(0)
      expect((await register(id, person('a@example.com'))).status).toBe(404)
      expect((await call('GET', '/events/manage')).status).toBe(401)
      expect((await call('GET', '/events/manage', adminToken)).body.meta.total).toBe(1)

      await call('PATCH', `/events/${id}`, adminToken, { status: 'published' })
      const detail = (await call('GET', '/events/by-slug/vi/seed-quality')).body.data
      expect(detail).toMatchObject({ id, registrationOpen: true, remainingSeats: null })
      expect(detail.agenda).toEqual([{ time: '08:00', title: text('Welcome') }])

      const total = async (query: string) => (await call('GET', `/events?${query}`)).body.meta.total
      expect(await total('from=2099-12-05T10:00:00Z')).toBe(0)
      expect(await total('from=2099-12-05T02:00:00Z&to=2099-12-31T00:00:00Z')).toBe(1)
      expect(await total('to=2099-12-01T00:00:00Z')).toBe(0)
      expect((await call('GET', '/events?from=2099-12-01')).status).toBe(400)

      const early = { endAt: '2099-12-04T08:30:00+07:00' }
      expect((await call('PATCH', `/events/${id}`, adminToken, early)).status).toBe(400)
      expect((await call('DELETE', `/events/${id}`, adminToken)).status).toBe(200)
    })

    describe('speakers', () => {
      const applyAs = async (fields: object) => {
        const dto = {
          applicantType: 'organization',
          name: 'Seed Co',
          taxCode: '0101234567',
          email: 'ann@example.com',
          phone: '0900000000',
          attachments: [{ filename: 'a.pdf', data: Buffer.from('%PDF-1.4 test').toString('base64') }],
          agreeToCharter: true,
          ...fields
        }
        const { status, body } = await call('POST', '/members/applications', undefined, dto)
        expect(status).toBe(201)
        if (dto.applicantType === 'organization') {
          const members = app.get<Model<object>>(getModelToken('Member'))
          await members.updateOne({ _id: body.data.id }, { profile: { representatives: [{ name: 'Ann' }] } })
        }
        return body.data.id as string
      }

      const setStatus = async (memberId: string, status: string) => {
        const response = await call('PATCH', `/members/${memberId}`, adminToken, { status })
        expect(response.status).toBe(200)
      }

      const approvedMember = async (fields: object = {}) => {
        const memberId = await applyAs(fields)
        await setStatus(memberId, 'approved')
        return memberId
      }

      const speakersOf = async (eventId: string) =>
        (await call('GET', `/events/${eventId}`)).body.data.speakers

      it('offers the approved members only, without their contact details', async () => {
        const organization = await approvedMember()
        const individual = await approvedMember({
          applicantType: 'individual',
          name: 'Dr. (E)',
          email: 'e@example.com'
        })
        await applyAs({ name: 'Pending Co', email: 'p@example.com' })

        const url = '/events/manage/speaker-options'
        expect((await call('GET', url)).status).toBe(401)
        expect((await call('GET', url, adminToken)).body.data).toEqual([
          { memberId: individual, applicantType: 'individual', name: 'Dr. (E)', organization: text('') },
          {
            memberId: organization,
            applicantType: 'organization',
            name: 'Ann',
            organization: text('Seed Co')
          }
        ])

        const found = async (search: string) =>
          (await call('GET', `${url}?search=${encodeURIComponent(search)}`, adminToken)).body.meta.total
        expect(await found('seed')).toBe(1)
        expect(await found('ann')).toBe(1)
        expect(await found('(e')).toBe(1)
        expect(await found('.*')).toBe(0)
      })

      it('copies a speaker from the member unless the event says otherwise', async () => {
        const memberId = await approvedMember()
        const other = { memberId, name: 'Dr. Bo', organization: text('Seed Co lab') }
        const { id } = await createEvent({ speakers: [{ memberId }, other] })
        expect(await speakersOf(id)).toEqual([
          { memberId, name: 'Ann', organization: text('Seed Co') },
          other
        ])
      })

      it('takes a speaker written in by hand, with a picture', async () => {
        const guest = { name: 'Guest', organization: text('Lab'), avatarUrl: 'http://localhost/guest.png' }
        const { id } = await createEvent({ speakers: [guest] })
        expect(await speakersOf(id)).toEqual([guest])
      })

      it('refuses a speaker who is not an approved member', async () => {
        const pending = await applyAs({})
        const { id } = await createEvent()
        for (const speaker of [
          { memberId: pending },
          { memberId: '000000000000000000000000' },
          { organization: text('No name') }
        ]) {
          const response = await call('PATCH', `/events/${id}`, adminToken, { speakers: [speaker] })
          expect(response.status).toBe(400)
        }
        expect(await speakersOf(id)).toEqual([])
      })

      it('keeps a speaker whose approval is withdrawn, and drops a deleted member', async () => {
        const memberId = await approvedMember()
        const { id } = await createEvent({ speakers: [{ memberId }] })
        await setStatus(memberId, 'rejected')

        const kept = await call('PATCH', `/events/${id}`, adminToken, { speakers: [{ memberId }] })
        expect(kept.status).toBe(200)
        expect(kept.body.data.speakers).toEqual([{ memberId, name: 'Ann', organization: text('Seed Co') }])
        const another = { ...eventFields(), slug: text('another'), speakers: [{ memberId }] }
        expect((await call('POST', '/events', adminToken, another)).status).toBe(400)

        expect((await call('DELETE', `/members/${memberId}`, adminToken)).status).toBe(200)
        expect(await speakersOf(id)).toEqual([])
      })
    })

    it('lists the events with the seats taken, to follow their registrations', async () => {
      const first = await createEvent({ capacity: 5 })
      const later = { startAt: '2099-12-09T08:30:00+07:00', endAt: '2099-12-09T11:30:00+07:00' }
      const second = await createEvent({
        ...later,
        status: 'draft',
        title: text('Seed fair'),
        slug: text('seed-fair')
      })
      await register(first.id, person('a@example.com', 2))
      const cancelled = await register(first.id, person('b@example.com'))
      const url = `/events/${first.id}/registrations/${cancelled.body.data.id}`
      await call('PATCH', url, adminToken, { status: 'cancelled' })

      expect((await call('GET', '/event-registrations/events')).status).toBe(401)
      const all = (await call('GET', '/event-registrations/events', adminToken)).body
      expect(all.meta.total).toBe(2)
      expect(all.data[0]).toMatchObject({ id: second.id, status: 'draft', registeredCount: 0 })
      expect(all.data[1]).toMatchObject({
        id: first.id,
        title: text('Seed quality'),
        capacity: 5,
        registeredCount: 2,
        registrationOpen: true
      })

      const page = await call('GET', '/event-registrations/events?limit=1&page=2', adminToken)
      expect(page.body.data.map((item: { id: string }) => item.id)).toEqual([first.id])
      expect(page.body.meta.totalPages).toBe(2)
      const found = await call('GET', '/event-registrations/events?search=FAIR', adminToken)
      expect(found.body.data.map((item: { id: string }) => item.id)).toEqual([second.id])
    })

    it('exports an event to a calendar', async () => {
      const { id } = await createEvent()
      const response = await app.inject({ method: 'GET', url: `/api/events/${id}/calendar.ics` })
      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toContain('text/calendar')
      expect(response.body).toContain('DTSTART:20991205T013000Z')
      expect(response.body).toContain('LOCATION:Hall A\\, floor 2')
    })

    it('registers an email once and mails a confirmation', async () => {
      const { id } = await createEvent()
      const created = await register(id, person('Ann@Example.com'))
      expect(created.status).toBe(201)
      expect(created.body.data).toMatchObject({ email: 'ann@example.com', status: 'registered' })
      expect(mail.sent.map((message) => message.to)).toEqual(['ann@example.com'])
      expect((await register(id, person('ann@example.com'))).status).toBe(409)
      expect((await register(id, person('b@example.com', 11))).status).toBe(400)

      expect((await call('GET', `/events/${id}/registrations`)).status).toBe(401)
      expect((await call('GET', `/events/${id}/registrations`, adminToken)).body.meta.total).toBe(1)
      expect((await call('DELETE', `/events/${id}`, adminToken)).status).toBe(409)
    })

    it('keeps the registration when the mail fails', async () => {
      const { id } = await createEvent()
      mail.fails = true
      expect((await register(id, person('a@example.com'))).status).toBe(201)
    })

    it('never exceeds the capacity, and frees seats on cancel and delete', async () => {
      const { id } = await createEvent({ capacity: 3 })
      const results = await Promise.all(
        ['a', 'b', 'c'].map((name) => register(id, person(`${name}@example.com`, 2)))
      )
      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409])
      const seats = async () => (await call('GET', `/events/${id}`)).body.data.remainingSeats
      expect(await seats()).toBe(1)

      const first = results.find((r) => r.status === 201)!.body.data
      const url = `/events/${id}/registrations/${first.id}`
      await call('PATCH', url, adminToken, { status: 'cancelled' })
      await call('PATCH', url, adminToken, { status: 'cancelled' })
      expect(await seats()).toBe(3)
      await call('PATCH', url, adminToken, { status: 'registered' })
      expect(await seats()).toBe(1)
      expect((await call('DELETE', url, adminToken)).status).toBe(200)
      expect(await seats()).toBe(3)
    })

    it('gives back the seats of a refused duplicate', async () => {
      const { id } = await createEvent({ capacity: 5 })
      await register(id, person('a@example.com'))
      expect((await register(id, person('a@example.com', 2))).status).toBe(409)
      expect((await call('GET', `/events/${id}`)).body.data.remainingSeats).toBe(4)
    })

    it.each([
      ['registration is off', { registrationEnabled: false }],
      ['the deadline passed', { registrationDeadline: '2000-01-01' }],
      ['the event started', { startAt: '2000-01-01T08:00:00+07:00' }]
    ])('refuses a registration when %s', async (_, fields) => {
      const { id } = await createEvent(fields)
      expect((await call('GET', `/events/${id}`)).body.data.registrationOpen).toBe(false)
      expect((await register(id, person('a@example.com'))).status).toBe(409)
    })
  })

  describe('members', () => {
    const pdf = Buffer.from('%PDF-1.4 test').toString('base64')
    const application = {
      applicantType: 'organization',
      name: 'Seed Co',
      taxCode: '0101234567',
      email: 'ann@example.com',
      phone: '0900000000',
      province: '',
      field: '',
      attachments: [{ filename: 'Đơn đăng ký.pdf', data: pdf }],
      agreeToCharter: true
    }
    const apply = (body: object) => call('POST', '/members/applications', undefined, body)

    it('lists an organisation publicly only once approved, without private details', async () => {
      const created = await apply(application)
      expect(created.status).toBe(201)
      expect(Object.keys(created.body.data).sort()).toEqual(['createdAt', 'id', 'status'])
      expect((await call('GET', '/members/directory')).body.data).toEqual([])
      expect((await call('GET', '/members')).status).toBe(401)

      const url = `/members/${created.body.data.id}`
      const approved = await call('PATCH', url, adminToken, { status: 'approved' })
      expect(approved.body.data.approvedAt).toBeDefined()
      const [listed] = (await call('GET', '/members/directory')).body.data
      expect(listed.name).toBe('Seed Co')
      expect(listed).not.toHaveProperty('email')
      expect(listed).not.toHaveProperty('taxCode')
    })

    it('serves attachments to the office only, and removes them with the application', async () => {
      const { id } = (await apply(application)).body.data
      const [attachment] = (await call('GET', `/members/${id}`, adminToken)).body.data.attachments
      expect((await call('GET', attachment.url)).status).toBe(401)
      const file = await app.inject({
        url: `/api${attachment.url}`,
        headers: { authorization: `Bearer ${adminToken}` }
      })
      expect(file.statusCode).toBe(200)
      expect(file.body).toBe('%PDF-1.4 test')
      expect((await call('DELETE', `/members/${id}`, adminToken)).status).toBe(200)
      expect((await call('GET', attachment.url, adminToken)).status).toBe(404)
    })

    it('refuses an invalid application', async () => {
      const notPdf = [{ filename: 'a.pdf', data: 'aGVsbG8=' }]
      expect((await apply({ ...application, attachments: notPdf })).status).toBe(400)
      expect((await apply({ ...application, taxCode: undefined })).status).toBe(400)
      expect((await apply({ ...application, agreeToCharter: false })).status).toBe(400)
      expect((await apply({ ...application, status: 'approved' })).status).toBe(400)
    })

    it('lists the members of one status or several', async () => {
      const { id } = (await apply(application)).body.data
      await apply({ ...application, email: 'bo@example.com' })
      await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })

      const total = async (status: string) =>
        (await call('GET', `/members?status=${status}`, adminToken)).body.meta.total
      expect(await total('approved')).toBe(1)
      expect(await total('pending,reviewing,needs_info')).toBe(1)
      expect(await total('pending,approved')).toBe(2)
      expect((await call('GET', '/members?status=approved,unknown', adminToken)).status).toBe(400)
    })

    describe('accounts', () => {
      const approve = async (body: object = application) => {
        const { id } = (await apply(body)).body.data
        return (await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })).body.data
      }
      const sentPassword = () => /Mật khẩu tạm: (\S+)/.exec(mail.sent.at(-1)!.text)![1]
      const signIn = (password: string) =>
        call('POST', '/auth/login', undefined, { email: application.email, password })

      it('mails a member an account that only reaches their own data', async () => {
        const member = await approve()
        expect(member).toMatchObject({ account: 'created', invitationStatus: 'sent' })
        expect(member).not.toHaveProperty('userId')
        expect(mail.sent.map((message) => message.to)).toEqual([application.email])

        const login = await signIn(sentPassword())
        expect(login.status).toBe(200)
        const token = login.body.data.accessToken
        expect((await call('GET', '/auth/me', token)).body.data.permissions).toEqual(['member:portal'])
        expect((await call('GET', '/users', token)).status).toBe(403)
        expect((await call('GET', '/products/manage', token)).status).toBe(403)
        expect((await call('GET', '/members', token)).status).toBe(403)

        // Approving a second time changes nothing.
        await call('PATCH', `/members/${member.id}`, adminToken, { status: 'approved' })
        expect(mail.sent).toHaveLength(1)
      })

      it('can be left out of the user list, unless it holds another role', async () => {
        await approve()
        await createStaff([])
        const list = async (query = '') => (await call('GET', `/users${query}`, adminToken)).body
        const emails = async (query: string) =>
          (await list(query)).data.map((user: { email: string }) => user.email)

        expect((await list()).meta.total).toBe(3)
        // The account without any role stays.
        expect(await emails('?staff=true')).toEqual([STAFF.email, ADMIN.email])

        const users: { id: string; email: string; roleIds: string[] }[] = (await list()).data
        const find = (email: string) => users.find((user) => user.email === email)!
        const member = find(application.email)
        await call('PUT', `/users/${member.id}/roles`, adminToken, {
          roleIds: [...member.roleIds, ...find(ADMIN.email).roleIds]
        })
        expect(await emails('?staff=true')).toContain(application.email)
      })

      it('replaces the password when the invitation is sent again', async () => {
        const { id } = await approve()
        const first = sentPassword()
        expect((await call('POST', `/members/${id}/invitation`, adminToken)).status).toBe(200)
        expect((await signIn(first)).status).toBe(401)
        expect((await signIn(sentPassword())).status).toBe(200)
      })

      it('closes the account with the approval, and deletes it with the member', async () => {
        const { id } = await approve()
        const password = sentPassword()
        await call('PATCH', `/members/${id}`, adminToken, { status: 'rejected' })
        expect((await signIn(password)).status).toBe(401)
        await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })
        expect((await signIn(password)).status).toBe(200)
        await call('DELETE', `/members/${id}`, adminToken)
        expect((await signIn(password)).status).toBe(401)
        expect((await call('GET', '/users', adminToken)).body.meta.total).toBe(1)
      })

      it('never changes an account that already exists', async () => {
        const member = await approve({ ...application, email: ADMIN.email })
        expect(member.account).toBe('existing')
        expect(mail.sent).toEqual([])
        expect((await call('POST', `/members/${member.id}/invitation`, adminToken)).status).toBe(400)
        await call('DELETE', `/members/${member.id}`, adminToken)
        expect((await call('POST', '/auth/login', undefined, ADMIN)).status).toBe(200)
      })

      it('keeps the approval when the mail cannot be sent', async () => {
        mail.fails = true
        expect(await approve()).toMatchObject({ status: 'approved', invitationStatus: 'failed' })
      })
    })

    it('needs no tax code from an individual', async () => {
      const body = { ...application, applicantType: 'individual', taxCode: '' }
      expect((await apply(body)).status).toBe(201)
    })
  })

  describe('branches', () => {
    const join = async (name: string, approved = true) => {
      const body = {
        applicantType: 'individual',
        name,
        email: `${name.toLowerCase()}@example.com`,
        phone: '0900000000',
        attachments: [{ filename: 'a.pdf', data: Buffer.from('%PDF-1.4 test').toString('base64') }],
        agreeToCharter: true
      }
      const { id } = (await call('POST', '/members/applications', undefined, body)).body.data
      if (approved) await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })
      return id as string
    }
    const create = async (name: string) =>
      (await call('POST', '/branches', adminToken, { name })).body.data.id as string
    const names = async (url: string) =>
      (await call('GET', url, adminToken)).body.data.map((item: { name: string }) => item.name)
    const branchOf = async (memberId: string) =>
      (await call('GET', `/members/${memberId}`, adminToken)).body.data.branches

    it('needs the permissions of the members', async () => {
      expect((await call('GET', '/branches')).status).toBe(401)
      await createStaff([await createRole('reader', ['member:read'])])
      const token = (await login(STAFF)).accessToken
      expect((await call('GET', '/branches', token)).status).toBe(200)
      expect((await call('POST', '/branches', token, { name: 'North' })).status).toBe(403)
    })

    it('keeps one branch per name, and erases emptied details', async () => {
      const body = { name: '  Sông   Hồng ', scope: 'Red River delta', email: '' }
      const created = await call('POST', '/branches', adminToken, body)
      expect(created.status).toBe(201)
      expect(created.body.data).toMatchObject({
        name: 'Sông Hồng',
        scope: 'Red River delta',
        status: 'active',
        deputies: [],
        memberCount: 0
      })
      expect((await call('POST', '/branches', adminToken, { name: 'sông hồng' })).status).toBe(409)
      expect((await call('POST', '/branches', adminToken, { name: ' ' })).status).toBe(400)

      const url = `/branches/${created.body.data.id}`
      const updated = await call('PATCH', url, adminToken, { scope: '', status: 'inactive' })
      expect(updated.body.data).toMatchObject({ name: 'Sông Hồng', status: 'inactive' })
      expect(updated.body.data).not.toHaveProperty('scope')
      expect((await call('PATCH', url, adminToken, { name: null })).status).toBe(400)
      expect((await call('PATCH', url, adminToken, { status: 'closed' })).status).toBe(400)
    })

    it('appoints officers, picked among the members or typed in', async () => {
      const [ann, bo, pending] = [await join('Ann'), await join('Bo'), await join('Cy', false)]
      const picked = { memberId: ann, name: 'Dr Ann', phone: '0911111111', email: '' }
      const typed = { name: ' Dee ', email: 'dee@example.com' }
      const create = { name: 'North', leader: picked, deputies: [typed] }
      const created = await call('POST', '/branches', adminToken, create)
      expect(created.status).toBe(201)
      expect(created.body.data.leader).toEqual({ memberId: ann, name: 'Dr Ann', phone: '0911111111' })
      expect(created.body.data.deputies).toEqual([{ name: 'Dee', email: 'dee@example.com' }])

      const url = `/branches/${created.body.data.id}`
      const patch = (body: object) => call('PATCH', url, adminToken, body)
      const kept = await patch({ phone: '0922222222' })
      expect(kept.body.data.leader.name).toBe('Dr Ann')
      expect(kept.body.data.deputies).toHaveLength(1)

      // Not a member, already in an office, or without a name.
      expect((await patch({ deputies: [{ memberId: pending, name: 'Cy' }] })).status).toBe(400)
      expect((await patch({ deputies: [{ memberId: ann, name: 'Ann' }] })).status).toBe(400)
      expect((await patch({ leader: { name: ' ' } })).status).toBe(400)
      expect((await patch({ leader: 'Ann' })).status).toBe(400)

      // An officer stays after the approval is withdrawn, but not after the member is deleted.
      await patch({ deputies: [typed, { memberId: bo, name: 'Bo' }] })
      await call('PATCH', `/members/${bo}`, adminToken, { status: 'rejected' })
      const deputies = [{ memberId: bo, name: 'Bo B' }]
      expect((await patch({ leader: picked, deputies })).status).toBe(200)
      await call('DELETE', `/members/${bo}`, adminToken)
      await call('DELETE', `/members/${ann}`, adminToken)
      const after = (await call('GET', url, adminToken)).body.data
      expect(after).not.toHaveProperty('leader')
      expect(after.deputies).toEqual([])

      await patch({ leader: typed })
      expect((await patch({ leader: null })).body.data).not.toHaveProperty('leader')
    })

    it('gathers members, who may be in several branches', async () => {
      const north = await create('North')
      const south = await create('South')
      const [ann, bo, pending] = [await join('Ann'), await join('Bo'), await join('Cy', false)]
      const add = (branchId: string, memberIds: string[]) =>
        call('POST', `/branches/${branchId}/members`, adminToken, { memberIds })

      expect((await add(north, [ann, pending])).status).toBe(400)
      expect(await names(`/branches/${north}/members`)).toEqual([])
      expect((await add(north, [ann, bo])).body.data.memberCount).toBe(2)
      expect((await add(south, [bo])).body.data.memberCount).toBe(1)
      expect(await names(`/branches/${north}/members`)).toEqual(['Ann', 'Bo'])
      expect(await names(`/branches/${north}/candidates`)).toEqual([])
      expect(await names(`/branches/${north}/candidates?search=ann`)).toEqual([])

      expect((await call('DELETE', `/branches/${south}/members/${bo}`, adminToken)).status).toBe(200)
      expect((await call('DELETE', `/branches/${south}/members/${bo}`, adminToken)).status).toBe(404)
      expect(await branchOf(bo)).toEqual(['North'])
    })

    it('follows a rename, and is deleted only once empty', async () => {
      const id = await create('North')
      const member = await join('Ann')
      await call('PATCH', `/members/${member}`, adminToken, { branches: ['north'] })
      expect(await branchOf(member)).toEqual(['North'])

      await call('PATCH', `/branches/${id}`, adminToken, { name: 'Northern' })
      expect(await branchOf(member)).toEqual(['Northern'])
      expect((await call('DELETE', `/branches/${id}`, adminToken)).status).toBe(409)

      await call('PATCH', `/members/${member}`, adminToken, { branches: [] })
      expect(await branchOf(member)).toEqual([])
      expect((await call('DELETE', `/branches/${id}`, adminToken)).status).toBe(200)
      const gone = { branches: ['Northern'] }
      expect((await call('PATCH', `/members/${member}`, adminToken, gone)).status).toBe(400)
    })

    it('adopts the branches that were typed on members', async () => {
      const [ann, bo] = [await join('Ann'), await join('Bo')]
      const members = app.get<Model<{ branch: string }>>(getModelToken('Member'))
      await members.updateOne({ _id: ann }, { branch: 'Red River' })
      await members.updateOne({ _id: bo }, { branch: 'red river' })
      await app.get(BranchService).onApplicationBootstrap()

      const { data } = (await call('GET', '/branches', adminToken)).body
      expect(data).toHaveLength(1)
      expect(data[0].memberCount).toBe(2)
    })
  })

  describe('settings', () => {
    const smtp = { host: 'smtp.example.com', port: 587, user: 'office@example.com', password: 'secret' }

    it('publishes the website settings, never the mail ones', async () => {
      expect((await call('GET', '/settings/public')).body.data).toEqual({ contact: {}, site: {} })
      const contact = { phone: '024 3734 5549', email: '', address: { vi: 'Hà Nội' } }
      expect((await call('PUT', '/settings/contact', adminToken, contact)).status).toBe(200)
      await call('PUT', '/settings/site', adminToken, { slogan: { en: 'Seeds' } })
      await call('PUT', '/settings/mail', adminToken, smtp)

      const { data } = (await call('GET', '/settings/public')).body
      expect(data).toEqual({ contact, site: { slogan: { en: 'Seeds' } } })
      expect((await call('GET', '/settings')).status).toBe(401)
      expect((await call('PUT', '/settings/mail', undefined, smtp)).status).toBe(401)
    })

    it('keeps the mail password secret and ties it to its server', async () => {
      const saved = await call('PUT', '/settings/mail', adminToken, smtp)
      expect(saved.body.data.mail).toMatchObject({ hasPassword: true, source: 'database' })
      expect(JSON.stringify(saved.body)).not.toContain('secret')

      const withoutPassword = { ...smtp, password: undefined }
      expect((await call('PUT', '/settings/mail', adminToken, withoutPassword)).status).toBe(200)
      const moved = { ...withoutPassword, host: 'smtp.attacker.test' }
      expect((await call('PUT', '/settings/mail', adminToken, moved)).status).toBe(400)
    })

    it('writes the saved sign-in page in the invitation', async () => {
      const loginUrl = 'https://seed.example.com/vi/dang-nhap'
      await call('PUT', '/settings/mail', adminToken, { loginUrl })
      const body = {
        applicantType: 'individual',
        name: 'Ann',
        email: 'ann@example.com',
        phone: '0900000000',
        attachments: [{ filename: 'a.pdf', data: Buffer.from('%PDF-1.4').toString('base64') }],
        agreeToCharter: true
      }
      const { id } = (await call('POST', '/members/applications', undefined, body)).body.data
      await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })
      expect(mail.sent[0].text).toContain(loginUrl)
    })

    it('rejects invalid values', async () => {
      const link = { website: 'javascript:alert(1)' }
      expect((await call('PUT', '/settings/contact', adminToken, link)).status).toBe(400)
      expect((await call('PUT', '/settings/site', adminToken, { unknown: 1 })).status).toBe(400)
    })
  })

  describe('contacts', () => {
    const request = {
      name: 'Ann',
      email: 'ann@example.com',
      subject: 'Membership',
      message: 'How do we join?'
    }
    const answer = { subject: 'Re: Membership', message: 'Send us the form.' }

    const createContact = async () =>
      (await call('POST', '/contacts', undefined, request)).body.data.id as string

    it('mails a reply, records it and sets the status', async () => {
      const id = await createContact()
      await call('PATCH', `/contacts/${id}`, adminToken, { note: 'Call first' })
      const url = `/contacts/${id}/reply`
      expect((await call('POST', url, undefined, answer)).status).toBe(401)
      const injected = { ...answer, subject: 'Re\r\nBcc: x@example.com' }
      expect((await call('POST', url, adminToken, injected)).status).toBe(400)

      const sent = await call('POST', url, adminToken, { ...answer, status: 'resolved' })
      expect(sent.status).toBe(200)
      expect(mail.sent).toEqual([{ to: request.email, subject: answer.subject, text: answer.message }])
      expect(sent.body.data).toMatchObject({ status: 'resolved', note: 'Call first', replies: [answer] })

      const again = await call('POST', url, adminToken, answer)
      expect(again.body.data.replies).toHaveLength(2)
      expect(again.body.data.status).toBe('resolved')
    })

    it('records nothing when the mail is not sent', async () => {
      const id = await createContact()
      mail.fails = true
      const body = { ...answer, status: 'resolved' }
      expect((await call('POST', `/contacts/${id}/reply`, adminToken, body)).status).toBe(502)
      const { data } = (await call('GET', `/contacts/${id}`, adminToken)).body
      expect(data).toMatchObject({ status: 'new', replies: [] })
    })
  })

  describe('products', () => {
    const pdf = Buffer.from('%PDF-1.4 decision').toString('base64')
    const variety: Record<string, unknown> = {
      name: 'Lúa thuần GA-18',
      code: 'LUA-2022-0311',
      species: 'Lúa thuần',
      form: 'recognised',
      issuedOn: '2022-05-12',
      validity: 'valid',
      document: { filename: 'Quyết định.pdf', data: pdf }
    }

    beforeEach(async () => {
      // Categories are shared: a product picks one that exists.
      const created = await call('POST', '/product-categories/manage', adminToken, { name: 'Lúa' })
      variety.categoryId = created.body.data.id
    })

    const join = async (email: string, extra: object = {}) => {
      const body = {
        applicantType: 'organization',
        name: email,
        taxCode: '0100000000',
        email,
        phone: '0900000000',
        attachments: [{ filename: 'a.pdf', data: pdf }],
        agreeToCharter: true,
        ...extra
      }
      const { id } = (await call('POST', '/members/applications', undefined, body)).body.data
      // Refused as a duplicate from the second member on, which is fine.
      await call('POST', '/branches', adminToken, { name: 'Sông Hồng' })
      await call('PATCH', `/members/${id}`, adminToken, { status: 'approved', branches: ['Sông Hồng'] })
      const password = /Mật khẩu tạm: (\S+)/.exec(mail.sent.at(-1)!.text)![1]
      const token = (await login({ email, password })).accessToken
      return { id: id as string, token }
    }
    const publicList = async (memberId: string) =>
      (await call('GET', `/products?memberId=${memberId}`)).body.data
    const download = async (url: string) => (await app.inject({ url: `/api${url}` })).statusCode

    it('shows a product only after its approval, and locks it from then on', async () => {
      const member = await join('a@example.com')
      const created = await call('POST', '/member-portal/products', member.token, variety)
      expect(created.body.data).toMatchObject({ status: 'draft', revision: 1 })
      const { id } = created.body.data
      expect(await publicList(member.id)).toEqual([])
      expect(await download(`/products/${id}/document`)).toBe(404)

      const review = { status: 'approved', revision: 1 }
      // A draft is not the office's to review until its owner submits it.
      expect((await call('PATCH', `/products/manage/${id}`, adminToken, review)).status).toBe(400)
      expect((await call('GET', '/products/manage', adminToken)).body.meta.total).toBe(0)
      const submitted = await call('POST', `/member-portal/products/${id}/submit`, member.token)
      expect(submitted.body.data).toMatchObject({ status: 'pending' })
      expect((await call('POST', `/member-portal/products/${id}/submit`, member.token)).status).toBe(409)
      expect((await call('GET', '/products/manage', adminToken)).body.meta.total).toBe(1)
      expect((await call('PATCH', `/products/manage/${id}`, member.token, review)).status).toBe(403)
      expect((await call('PATCH', `/products/manage/${id}`, adminToken, review)).status).toBe(200)
      // Approval alone shows nothing: the owner publishes.
      expect(await download(`/products/${id}/document`)).toBe(404)
      const visibility = `/member-portal/products/${id}/visibility`
      expect((await call('PATCH', visibility, member.token, { isPublished: true })).status).toBe(200)
      const [listed] = await publicList(member.id)
      expect(listed).toMatchObject({ code: variety.code, documentName: 'Quyết định.pdf' })
      expect(listed).not.toHaveProperty('status')
      expect(await download(`/products/${id}/document`)).toBe(200)

      const changed = { ...variety, name: 'Changed', document: undefined }
      const url = `/member-portal/products/${id}`
      expect((await call('PUT', url, member.token, changed)).status).toBe(409)
      expect((await call('DELETE', url, member.token)).status).toBe(409)
      expect(await publicList(member.id)).toHaveLength(1)
    })

    it('refuses a review of content that the owner has since changed', async () => {
      const member = await join('a@example.com')
      const { id } = (await call('POST', '/member-portal/products', member.token, variety)).body.data
      const url = `/member-portal/products/${id}`
      await call('POST', `${url}/submit`, member.token)
      const changed = { ...variety, name: 'Changed', document: undefined }
      expect((await call('PUT', url, member.token, changed)).status).toBe(409)
      const [request] = (await call('GET', '/member-portal/approvals', member.token)).body.data
      expect((await call('DELETE', `/member-portal/approvals/${request.id}`, member.token)).status).toBe(200)
      expect((await call('PUT', url, member.token, changed)).body.data).toMatchObject({ revision: 2 })
      await call('POST', `${url}/submit`, member.token)
      const review = { status: 'approved', revision: 1 }
      expect((await call('PATCH', `/products/manage/${id}`, adminToken, review)).status).toBe(409)
      // A review on the page of the products closes the waiting request too.
      await call('PATCH', `/products/manage/${id}`, adminToken, { ...review, revision: 2 })
      expect((await call('GET', '/approvals', adminToken)).body.meta.total).toBe(0)
    })

    it('keeps members away from each other', async () => {
      const first = await join('a@example.com')
      const second = await join('b@example.com')
      const { id } = (await call('POST', '/member-portal/products', first.token, variety)).body.data
      const url = `/member-portal/products/${id}`

      expect((await call('GET', '/member-portal/products', second.token)).body.data).toEqual([])
      expect((await call('PUT', url, second.token, variety)).status).toBe(404)
      expect((await call('DELETE', url, second.token)).status).toBe(404)
      const owned = { ...variety, memberId: second.id }
      expect((await call('POST', '/member-portal/products', first.token, owned)).status).toBe(400)
    })

    it('hides everything of a member whose approval is withdrawn', async () => {
      const member = await join('a@example.com')
      const { id } = (await call('POST', '/member-portal/products', member.token, variety)).body.data
      await call('POST', `/member-portal/products/${id}/submit`, member.token)
      await call('PATCH', `/products/manage/${id}`, adminToken, { status: 'approved', revision: 1 })
      await call('PATCH', `/members/${member.id}`, adminToken, { status: 'rejected' })

      expect((await call('GET', `/products?memberId=${member.id}`)).status).toBe(404)
      expect(await download(`/products/${id}/document`)).toBe(404)
      await call('DELETE', `/members/${member.id}`, adminToken)
      expect((await call('GET', '/products/manage', adminToken)).body.meta.total).toBe(0)
    })

    it('publishes the profile a member writes, without private details', async () => {
      const member = await join('a@example.com')
      const other = await join('b@example.com')
      const profile = {
        about: { vi: 'Hạt giống', en: 'Seeds' },
        publicEmail: 'info@example.com',
        circulatingCount: 38
      }
      expect((await call('PUT', '/member-portal/profile', member.token, profile)).status).toBe(200)
      const taken = { ...profile, name: 'Another name' }
      expect((await call('PUT', '/member-portal/profile', member.token, taken)).status).toBe(400)

      const { data } = (await call('GET', `/members/directory/${member.id}`)).body
      expect(data).toMatchObject({
        profile: { ...profile, activity: { vi: '', en: '' }, representatives: [] },
        branches: ['Sông Hồng'],
        related: [{ id: other.id }]
      })
      expect(JSON.stringify(data)).not.toContain('a@example.com"},')
      expect(data).not.toHaveProperty('email')
      expect(data).not.toHaveProperty('phone')
      const own = (await call('GET', '/member-portal/profile', member.token)).body.data
      expect(own).not.toHaveProperty('note')
    })

    it('lets organisations only publish', async () => {
      const person = await join('c@example.com', { applicantType: 'individual' })
      expect((await call('POST', '/member-portal/products', person.token, variety)).status).toBe(400)
    })
  })

  describe('approvals', () => {
    const pdf = Buffer.from('%PDF-1.4 application').toString('base64')
    const text = (value: string) => ({ vi: value, en: value })
    const memberNews = '000000000000000000000001'

    const join = async (email: string) => {
      const application = {
        applicantType: 'individual',
        name: email,
        email,
        phone: '0900000000',
        attachments: [{ filename: 'a.pdf', data: pdf }],
        agreeToCharter: true
      }
      const { id } = (await call('POST', '/members/applications', undefined, application)).body.data
      await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })
      const password = /Mật khẩu tạm: (\S+)/.exec(mail.sent.at(-1)!.text)![1]
      return { id: id as string, token: (await login({ email, password })).accessToken }
    }

    const write = async (token: string, slug = 'mine') => {
      const post = { title: text('Mine'), slug: text(slug) }
      const created = await call('POST', '/member-portal/blog-posts', token, post)
      expect(created.status).toBe(201)
      expect(created.body.data.categoryId).toBe(memberNews)
      return created.body.data.id as string
    }

    const send = (token: string, type: string, targetId: string) =>
      call('POST', '/member-portal/approvals', token, { type, targetId })

    const decide = (id: string, body: object, token = adminToken) =>
      call('PATCH', `/approvals/${id}`, token, body)

    it('rejects with a reason the member reads, then approves and locks', async () => {
      const member = await join('a@example.com')
      const other = await join('b@example.com')
      const id = await write(member.token)
      const url = `/member-portal/blog-posts/${id}`
      expect((await send(other.token, 'blog', id)).status).toBe(404)

      const first = await send(member.token, 'blog', id)
      expect(first.body.data).toMatchObject({ status: 'pending', title: 'Mine' })
      expect((await send(member.token, 'blog', id)).status).toBe(409)
      expect((await call('PATCH', url, member.token, { title: text('New') })).status).toBe(409)
      expect((await call('GET', '/approvals/summary', adminToken)).body.data).toMatchObject({ blog: 1 })

      expect((await decide(first.body.data.id, { status: 'rejected' })).status).toBe(400)
      expect((await decide(first.body.data.id, { status: 'approved' }, member.token)).status).toBe(403)
      await decide(first.body.data.id, { status: 'rejected', reason: 'Add a picture' })
      const [seen] = (await call('GET', '/member-portal/approvals', member.token)).body.data
      expect(seen).toMatchObject({ status: 'rejected', reason: 'Add a picture' })
      expect((await decide(seen.id, { status: 'approved' })).status).toBe(409)

      const opened = await call('GET', `/approvals/${seen.id}/review`, adminToken)
      expect(opened.body.data).toMatchObject({
        record: { id, title: text('Mine') },
        history: [{ status: 'rejected', reason: 'Add a picture' }]
      })
      expect(opened.body.data.history[0].reviewerName).not.toBe('')
      expect((await call('GET', `/approvals/${seen.id}/review`, member.token)).status).toBe(403)

      expect((await call('PATCH', url, member.token, { title: text('New') })).status).toBe(200)
      expect((await call('PATCH', url, member.token, { status: 'published' })).status).toBe(400)
      expect((await call('PATCH', url, member.token, { categoryId: memberNews })).status).toBe(400)
      expect((await call('DELETE', `/blog/categories/${memberNews}`, adminToken)).status).toBe(409)
      const second = (await send(member.token, 'blog', id)).body.data
      const show = (isPublished: boolean, token = member.token) =>
        call('PATCH', `${url}/visibility`, token, { isPublished })
      expect((await show(true)).status).toBe(409)
      expect((await decide(second.id, { status: 'approved' })).status).toBe(200)
      // Approving records the decision only: the owner shows and hides it.
      expect((await call('GET', `/blog/posts/${id}`)).status).toBe(404)
      expect((await show(true, other.token)).status).toBe(404)
      expect((await show(true)).status).toBe(200)
      expect((await call('GET', `/blog/posts/${id}`)).status).toBe(200)
      expect((await show(false)).status).toBe(200)
      expect((await call('GET', `/blog/posts/${id}`)).status).toBe(404)
      expect((await call('PATCH', url, member.token, { title: text('Late') })).status).toBe(409)
      expect((await call('DELETE', url, member.token)).status).toBe(409)
      expect((await send(member.token, 'blog', id)).status).toBe(409)
    })

    it('publishes events and research projects, and puts a member into a branch', async () => {
      const member = await join('a@example.com')
      const event = {
        title: text('Fair'),
        slug: text('fair'),
        startAt: '2027-01-01T08:00:00Z',
        endAt: '2027-01-01T10:00:00Z'
      }
      const eventId = (await call('POST', '/member-portal/events', member.token, event)).body.data.id
      const project = { title: text('Rice') }
      const created = await call('POST', '/member-portal/research-projects', member.token, project)
      expect(created.body.data).toMatchObject({ approvalStatus: 'draft' })
      expect((await call('GET', '/research/projects/manage', adminToken)).body.meta.total).toBe(0)
      const branch = (await call('POST', '/branches', adminToken, { name: 'Sông Hồng' })).body.data

      for (const [type, targetId] of [
        ['event', eventId],
        ['research', created.body.data.id],
        ['branch_join', branch.id]
      ]) {
        const sent = await send(member.token, type, targetId)
        expect(sent.status).toBe(201)
        expect((await decide(sent.body.data.id, { status: 'approved' })).status).toBe(200)
      }
      const mine = '/member-portal/approvals'
      const own = (await call('GET', `${mine}?status=approved&type=event`, member.token)).body.data
      expect(own).toHaveLength(1)
      const read = await call('GET', `${mine}/${own[0].id}/review`, member.token)
      expect(read.body.data.record).not.toBeNull()
      expect(read.body.data.history[0].reviewerName).toBe('')
      const other = await join('b@example.com')
      expect((await call('GET', `${mine}/${own[0].id}/review`, other.token)).status).toBe(404)
      expect((await call('GET', `${mine}/summary`, member.token)).body.data.event).toBe(0)

      for (const item of (await call('GET', '/approvals?status=approved', adminToken)).body.data) {
        const opened = await call('GET', `/approvals/${item.id}/review`, adminToken)
        expect(opened.body.data.record).not.toBeNull()
      }
      expect((await call('GET', `/events/${eventId}`)).status).toBe(404)
      expect((await call('GET', '/research/projects')).body.data).toHaveLength(0)
      for (const path of [`events/${eventId}`, `research-projects/${created.body.data.id}`]) {
        const url = `/member-portal/${path}/visibility`
        expect((await call('PATCH', url, member.token, { isPublished: true })).status).toBe(200)
      }
      expect((await call('GET', `/events/${eventId}`)).status).toBe(200)
      expect((await call('GET', '/research/projects')).body.data).toHaveLength(1)
      expect((await call('GET', `/members/${member.id}`, adminToken)).body.data.branches).toEqual([
        'Sông Hồng'
      ])
    })

    it('shows the office only the types it may decide, and drops what is deleted', async () => {
      const member = await join('a@example.com')
      const id = await write(member.token)
      const sent = (await send(member.token, 'blog', id)).body.data
      await createStaff([await createRole('events', ['event:manage'])])
      const staff = (await login(STAFF)).accessToken
      expect((await call('GET', '/approvals', staff)).body.meta.total).toBe(0)
      expect((await call('GET', '/approvals?type=blog', staff)).body.meta.total).toBe(0)
      expect((await decide(sent.id, { status: 'approved' }, staff)).status).toBe(403)
      expect((await call('GET', '/approvals', member.token)).status).toBe(403)

      await call('DELETE', `/members/${member.id}`, adminToken)
      expect((await call('GET', '/approvals', adminToken)).body.meta.total).toBe(0)
      expect((await call('GET', `/blog/manage/posts/${id}`, adminToken)).status).toBe(404)
    })

    it('needs no review of research written by someone who may approve', async () => {
      const url = '/research/projects/manage'
      const created = await call('POST', url, adminToken, { title: text('Maize'), isPublished: true })
      expect(created.body.data).toMatchObject({ approvalStatus: 'approved' })
      const { id } = created.body.data
      const edited = await call('PATCH', `${url}/${id}`, adminToken, { leader: 'A' })
      expect(edited.body.data).toMatchObject({ approvalStatus: 'approved' })
      expect((await call('GET', '/research/projects')).body.data).toHaveLength(1)

      await createStaff([await createRole('editors', ['research:manage'])])
      const staff = (await login(STAFF)).accessToken
      const changed = await call('PATCH', `${url}/${id}`, staff, { leader: 'B' })
      expect(changed.body.data).toMatchObject({ approvalStatus: 'pending' })
      const waiting = await call('POST', url, staff, { title: text('Bean') })
      expect(waiting.body.data).toMatchObject({ approvalStatus: 'pending' })
    })

    it('takes images and PDF files of members, by their content', async () => {
      const member = await join('a@example.com')
      const upload = (data: string) =>
        call('POST', '/member-portal/media', member.token, {
          filename: 'x.html',
          data: Buffer.from(data, 'latin1').toString('base64')
        })
      const stored = await upload('%PDF-1.4 x')
      expect(stored.body.data).toMatchObject({ mimeType: 'application/pdf', originalName: 'x.pdf' })
      expect((await upload('<script>alert(1)</script>')).status).toBe(400)
      expect((await call('POST', '/media', member.token, {})).status).toBe(403)
    })

    it('pushes changes over the socket to the office and to the sender only', async () => {
      const member = await join('a@example.com')
      const other = await join('b@example.com')
      await app.listen(0, '127.0.0.1')
      const base = await app.getUrl()
      const open = (token: string) => {
        const socket = io(`${base}/approvals`, { auth: { token }, transports: ['websocket'] })
        const seen: [string, { status: string; reason: string }][] = []
        socket.onAny((name: string, data) => seen.push([name, data]))
        const ready = new Promise<void>((resolve, reject) => {
          socket.on('connect', () => resolve())
          socket.on('connect_error', reject)
        })
        return { socket, seen, ready }
      }
      const clients = [open(adminToken), open(member.token), open(other.token)]
      const intruder = open('not-a-token')
      try {
        await expect(intruder.ready).rejects.toThrow('Authentication required')
        await Promise.all(clients.map((client) => client.ready))
        const sent = (await send(member.token, 'blog', await write(member.token))).body.data
        await decide(sent.id, { status: 'rejected', reason: 'No' })
        await new Promise((resolve) => setTimeout(resolve, 300))
        const [office, owner, stranger] = clients.map((client) => client.seen)
        expect(office.map(([name]) => name)).toEqual(['approval:created', 'approval:updated'])
        expect(owner[1][1]).toMatchObject({ status: 'rejected', reason: 'No' })
        expect(stranger).toEqual([])
      } finally {
        for (const client of [...clients, intruder]) client.socket.close()
      }
    })
  })

  describe('lists', () => {
    const text = (value: string) => ({ vi: value, en: value })

    const sendContact = async (fields: object = {}) => {
      const contact = { name: 'Ann', email: 'ann@example.com', subject: 'Hi', message: 'Hello', ...fields }
      expect((await call('POST', '/contacts', undefined, contact)).status).toBe(201)
    }

    const found = async (url: string, search: string) =>
      (await call('GET', `${url}?search=${encodeURIComponent(search)}`, adminToken)).body.meta.total

    it('pages through a list without repeating a record', async () => {
      for (const name of ['A', 'B', 'C']) await sendContact({ name })

      const first = (await call('GET', '/contacts?limit=2', adminToken)).body
      expect(first.meta).toEqual({ total: 3, page: 1, limit: 2, totalPages: 2 })
      const second = (await call('GET', '/contacts?limit=2&page=2', adminToken)).body
      const names = [...first.data, ...second.data].map((item: { name: string }) => item.name)
      expect(names).toEqual(['C', 'B', 'A'])

      const beyond = await call('GET', '/contacts?page=9', adminToken)
      expect(beyond.body).toMatchObject({ data: [], meta: { total: 3, page: 9, limit: 20 } })
    })

    it('rejects a query it cannot serve', async () => {
      const queries = [
        'page=0',
        'page=1.5',
        'page=100001',
        'page=1e300',
        'limit=0',
        'limit=101',
        `search=${'a'.repeat(101)}`,
        'search=a&search=b',
        'unknown=1'
      ]
      for (const query of queries) {
        expect([query, (await call('GET', `/contacts?${query}`, adminToken)).status]).toEqual([query, 400])
      }
    })

    it('searches a part of a text in any letter case, taken literally', async () => {
      await sendContact({ company: 'Giống Đậu Xanh', message: 'secret words' })
      await sendContact({ name: 'Bo', email: 'bo@example.com' })

      expect(await found('/contacts', 'đậu x')).toBe(1)
      expect(await found('/contacts', '  ĐẬU  ')).toBe(1)
      expect(await found('/contacts', 'đậu'.normalize('NFD'))).toBe(1)
      expect(await found('/contacts', 'BO@EXAMPLE')).toBe(1)
      expect(await found('/contacts', '.*')).toBe(0)
      expect(await found('/contacts', 'secret')).toBe(0)
      expect(await found('/contacts', '   ')).toBe(2)
      expect(await found('/users', 'super adm')).toBe(1)
    })

    it('searches with or without Vietnamese accents', async () => {
      await sendContact({ company: 'Giống Lúa Đồng Tháp' })
      await sendContact({ name: 'Nguyễn Văn An'.normalize('NFD'), email: 'an@example.com' })
      await sendContact({ name: 'Lia', email: 'lia@example.com' })

      expect(await found('/contacts', 'lua dong thap')).toBe(1)
      expect(await found('/contacts', 'LỤA ĐỒNG')).toBe(1)
      expect(await found('/contacts', 'nguyen van')).toBe(1)
      expect(await found('/contacts', 'Nguyễn')).toBe(1)
      expect(await found('/contacts', 'lia')).toBe(1)
    })

    it('filters the contact requests by status', async () => {
      await sendContact({ name: 'Khoa', email: 'k@example.com' })
      await sendContact({ name: 'Bình', email: 'b@example.com' })
      const { data } = (await call('GET', '/contacts', adminToken)).body
      await call('PATCH', `/contacts/${data[0].id}`, adminToken, { status: 'resolved' })

      const total = async (query: string) =>
        (await call('GET', `/contacts?${query}`, adminToken)).body.meta.total
      expect(await total('status=new')).toBe(1)
      expect(await total('status=resolved&search=binh')).toBe(1)
      expect(await total('status=resolved&search=khoa')).toBe(0)
      expect((await call('GET', '/contacts?status=done', adminToken)).status).toBe(400)
    })

    it('sorts every list with an index, never in memory', async () => {
      const lists: [string, object, object][] = [
        ['User', {}, { createdAt: -1, _id: -1 }],
        ['Contact', {}, { createdAt: -1, _id: -1 }],
        ['Contact', { status: 'new' }, { createdAt: -1, _id: -1 }],
        ['Media', {}, { createdAt: -1, _id: -1 }],
        ['Member', {}, { createdAt: -1, _id: -1 }],
        ['Member', { status: 'pending' }, { createdAt: -1, _id: -1 }],
        ['Member', { status: 'approved' }, { name: 1, _id: 1 }],
        ['Member', { status: 'approved', applicantType: 'organization' }, { name: 1, _id: 1 }],
        ['Product', {}, { updatedAt: -1, _id: -1 }],
        ['Product', { status: 'pending' }, { updatedAt: -1, _id: -1 }]
      ]
      for (const [name, filter, sort] of lists) {
        const model = app.get<Model<unknown>>(getModelToken(name), { strict: false })
        await model.init()
        // The chosen plan only: the ones it was compared with may sort in memory.
        const [result] = [
          await model
            .find(filter)
            .sort(sort as never)
            .explain()
        ].flat() as unknown as {
          queryPlanner: { winningPlan: object }
        }[]
        const plan = JSON.stringify(result.queryPlanner.winningPlan)
        expect([name, filter, plan.includes('"stage":"SORT"')]).toEqual([name, filter, false])
      }
    })

    it('offers search on every paginated list', async () => {
      const event = await call('POST', '/events', adminToken, {
        title: text('Seed day'),
        slug: text('seed-day'),
        startAt: '2099-12-05T08:30:00+07:00',
        endAt: '2099-12-05T17:00:00+07:00',
        status: 'published',
        registrationEnabled: true
      })
      const registrations = `/events/${event.body.data.id}/registrations`
      const person = { name: 'Cam', organization: 'Seed Co', email: 'cam@example.com' }
      expect((await call('POST', registrations, undefined, person)).status).toBe(201)

      const urls = [
        '/users',
        '/contacts',
        '/media',
        '/blog/posts',
        '/blog/manage/posts',
        '/events',
        '/events/manage',
        '/events/manage/speaker-options',
        registrations,
        '/event-registrations/events',
        '/members',
        '/members/directory',
        '/products/manage'
      ]
      for (const url of urls) expect([url, await found(url, 'no such text')]).toEqual([url, 0])

      expect(await found('/events', 'SEED DAY')).toBe(1)
      expect(await found('/events/manage', 'seed')).toBe(1)
      expect(await found(registrations, 'seed co')).toBe(1)
      expect(await found('/event-registrations/events', 'seed day')).toBe(1)
    })

    it('narrows the filters of a list instead of replacing them', async () => {
      const category = { name: text('News'), slug: text('news') }
      const categoryId = (await call('POST', '/blog/categories', adminToken, category)).body.data.id
      const create = async (slug: string, title: string, tag: string, status: string) => {
        const post = { categoryId, title: text(title), slug: text(slug), status }
        const tags = { vi: [tag], en: [] }
        expect((await call('POST', '/blog/posts', adminToken, { ...post, tags })).status).toBe(201)
      }
      await create('a', 'Rice harvest', 'event', 'published')
      await create('b', 'Rice market', 'market', 'published')
      await create('c', 'Rice draft', 'event', 'draft')

      const total = async (url: string) => (await call('GET', url, adminToken)).body.meta.total
      expect(await total('/blog/posts?search=rice')).toBe(2)
      expect(await total('/blog/posts?search=rice&tag=event')).toBe(1)
      expect(await total('/blog/manage/posts?search=rice&tag=event')).toBe(2)
      expect(await total('/blog/manage/posts?search=market&status=draft')).toBe(0)
    })

    it('does not search private details of members in the public directory', async () => {
      const application = {
        applicantType: 'organization',
        name: 'Seed Co',
        taxCode: '0101234567',
        email: 'office@example.com',
        phone: '0900000000',
        attachments: [{ filename: 'a.pdf', data: Buffer.from('%PDF-1.4 test').toString('base64') }],
        agreeToCharter: true
      }
      const { id } = (await call('POST', '/members/applications', undefined, application)).body.data
      await call('PATCH', `/members/${id}`, adminToken, { status: 'approved' })
      const members = app.get<Model<object>>(getModelToken('Member'))
      await members.updateOne({ _id: id }, { profile: { representatives: [{ name: 'Ann' }] } })

      expect(await found('/members/directory', 'seed')).toBe(1)
      for (const hidden of ['office@', '0101234567', '0900000000', 'Ann']) {
        expect(await found('/members/directory', hidden)).toBe(0)
        expect(await found('/members', hidden)).toBe(1)
      }
    })

    it('pages and searches the uploaded files', async () => {
      for (const filename of ['logo.png', 'banner.png']) {
        const upload = { filename, mimeType: 'image/png', data: 'aGVsbG8=', folder: 'site' }
        expect((await call('POST', '/media', adminToken, upload)).status).toBe(201)
      }
      const { body } = await call('GET', '/media?limit=1', adminToken)
      expect(body.meta).toEqual({ total: 2, page: 1, limit: 1, totalPages: 2 })
      expect(body.data[0].originalName).toBe('banner.png')
      expect(await found('/media', 'logo')).toBe(1)
      expect(await found('/media', 'site')).toBe(2)
    })
  })

  describe('partial updates', () => {
    it('keeps the fields that a PATCH does not send', async () => {
      const contact = { name: 'Ann', email: 'ann@example.com', subject: 'Hi', message: 'Hello' }
      const created = await call('POST', '/contacts', undefined, contact)
      const url = `/contacts/${created.body.data.id}`

      const noted = await call('PATCH', url, adminToken, { note: 'Called back' })
      expect(noted.body.data).toMatchObject({ ...contact, status: 'new', note: 'Called back' })
      const resolved = await call('PATCH', url, adminToken, { status: 'resolved' })
      expect(resolved.body.data).toMatchObject({ ...contact, status: 'resolved', note: 'Called back' })
      expect((await call('PATCH', url, adminToken, { status: null })).status).toBe(400)
    })
  })

  describe('dynamic roles', () => {
    it('applies permission changes without a new login', async () => {
      const roleId = await createRole('viewer', [])
      await createStaff([roleId])
      const { accessToken } = await login(STAFF)

      expect((await call('GET', '/users', accessToken)).status).toBe(403)
      await call('PATCH', `/roles/${roleId}`, adminToken, { permissions: ['user:read'] })
      expect((await call('GET', '/users', accessToken)).status).toBe(200)
      await call('PATCH', `/roles/${roleId}`, adminToken, { permissions: [] })
      expect((await call('GET', '/users', accessToken)).status).toBe(403)
    })

    it('rejects unknown permissions, null values and duplicate slugs', async () => {
      const id = await createRole('viewer', [])
      const unknown = { name: 'x', slug: 'other', permissions: ['nope:nope'] }
      expect((await call('POST', '/roles', adminToken, unknown)).status).toBe(400)
      expect((await call('PATCH', `/roles/${id}`, adminToken, { name: null })).status).toBe(400)
      const duplicate = { name: 'x', slug: 'viewer', permissions: [] }
      expect((await call('POST', '/roles', adminToken, duplicate)).status).toBe(409)
    })

    it('refuses to delete a role that is in use', async () => {
      const roleId = await createRole('viewer', [])
      const userId = await createStaff([roleId])
      expect((await call('DELETE', `/roles/${roleId}`, adminToken)).status).toBe(409)
      await call('PUT', `/users/${userId}/roles`, adminToken, { roleIds: [] })
      expect((await call('DELETE', `/roles/${roleId}`, adminToken)).status).toBe(200)
    })

    it('protects the super admin role and account', async () => {
      const roles = (await call('GET', '/roles', adminToken)).body.data as { id: string; slug: string }[]
      const superRole = roles.find((role) => role.slug === 'super_admin')!
      const me = (await call('GET', '/auth/me', adminToken)).body.data

      expect((await call('PATCH', `/roles/${superRole.id}`, adminToken, { name: 'x' })).status).toBe(403)
      expect((await call('DELETE', `/roles/${superRole.id}`, adminToken)).status).toBe(403)
      expect((await call('DELETE', `/users/${me.id}`, adminToken)).status).toBe(403)
    })

    it('keeps one super admin when two disable each other at once', async () => {
      const roles = (await call('GET', '/roles', adminToken)).body.data as { id: string; slug: string }[]
      const superRole = roles.find((role) => role.slug === 'super_admin')!
      const secondId = await createStaff([superRole.id])
      const firstId = (await call('GET', '/auth/me', adminToken)).body.data.id as string
      const second = await login(STAFF)

      const results = await Promise.all([
        call('PATCH', `/users/${secondId}`, adminToken, { disabled: true }),
        call('PATCH', `/users/${firstId}`, second.accessToken, { disabled: true })
      ])
      expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    })

    it('stops a limited manager from gaining more access', async () => {
      const managerRole = await createRole('manager', ['user:read', 'user:manage', 'role:manage'])
      const strongerRole = await createRole('auditor', ['role:read'])
      const managerId = await createStaff([managerRole])
      const { accessToken } = await login(STAFF)
      const adminId = (await call('GET', '/auth/me', adminToken)).body.data.id as string
      const newUser = { email: 'new@example.com', password: 'Some-long-password', name: 'New' }

      const attempts = await Promise.all([
        call('POST', '/roles', accessToken, { name: 'x', slug: 'xx', permissions: ['role:read'] }),
        call('PATCH', `/roles/${strongerRole}`, accessToken, { permissions: [] }),
        call('DELETE', `/roles/${strongerRole}`, accessToken),
        call('POST', '/users', accessToken, { ...newUser, roleIds: [strongerRole] }),
        call('PATCH', `/users/${adminId}`, accessToken, { password: 'Taken-over-password' }),
        call('PUT', `/users/${managerId}/roles`, accessToken, { roleIds: [strongerRole] })
      ])
      expect(attempts.map((r) => r.status)).toEqual([403, 403, 403, 403, 403, 403])

      const allowed = await call('POST', '/users', accessToken, { ...newUser, roleIds: [managerRole] })
      expect(allowed.status).toBe(201)
    })
  })
})
