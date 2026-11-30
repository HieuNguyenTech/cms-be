import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { Test } from '@nestjs/testing'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { AppModule } from '@app/app.module'
import { setupApp } from '@app/app.setup'
import { CacheService } from '@app/core/cache/cache.service'
import { MemoryCacheService } from './memory-cache.service'

const ADMIN = { email: 'admin@example.com', password: 'correct-horse-battery' }
const STAFF = { email: 'staff@example.com', password: 'another-long-password' }

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

describe('API (e2e)', () => {
  let mongo: MongoMemoryServer
  let app: NestFastifyApplication
  let adminToken: string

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
        newPassword: 'a-brand-new-password'
      })
      expect(change.status).toBe(200)
      expect((await call('GET', '/auth/me', other.accessToken)).status).toBe(401)
      const refresh = await call('POST', '/auth/refresh', undefined, { refreshToken: other.refreshToken })
      expect(refresh.status).toBe(401)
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

    it('starts the introduction menu with the fixed parent and no pages', async () => {
      const { status, body } = await call('GET', '/association/introduction')
      expect(status).toBe(200)
      expect(body.data).toEqual({ slug: { vi: 'gioi-thieu', en: 'about' }, categories: [] })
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
      const newUser = { email: 'new@example.com', password: 'some-long-password', name: 'New' }

      const attempts = await Promise.all([
        call('POST', '/roles', accessToken, { name: 'x', slug: 'xx', permissions: ['role:read'] }),
        call('PATCH', `/roles/${strongerRole}`, accessToken, { permissions: [] }),
        call('DELETE', `/roles/${strongerRole}`, accessToken),
        call('POST', '/users', accessToken, { ...newUser, roleIds: [strongerRole] }),
        call('PATCH', `/users/${adminId}`, accessToken, { password: 'taken-over-password' }),
        call('PUT', `/users/${managerId}/roles`, accessToken, { roleIds: [strongerRole] })
      ])
      expect(attempts.map((r) => r.status)).toEqual([403, 403, 403, 403, 403, 403])

      const allowed = await call('POST', '/users', accessToken, { ...newUser, roleIds: [managerRole] })
      expect(allowed.status).toBe(201)
    })
  })
})
