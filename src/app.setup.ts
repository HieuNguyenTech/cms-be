import fastifyHelmet from '@fastify/helmet'
import { ValidationPipe } from '@nestjs/common'
import { NestFastifyApplication } from '@nestjs/platform-fastify'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'
import { ResponseInterceptor } from './common/interceptors/response.interceptor'
import { APP_CONFIG, AppConfig } from './config/app-config'
import { ApprovalIoAdapter } from './modules/approval/approval-io.adapter'
import { APPLICATION_BODY_LIMIT, PROFILE_BODY_LIMIT } from './modules/member/member.limits'
import { PRODUCT_BODY_LIMIT } from './modules/product/product.limits'

/** Room for a 5 MB file once encoded. */
const UPLOAD_BODY_LIMIT = 7 * 1024 * 1024
/** A chunk of a video: 4 MB of file is about 5.4 MB of base64. */
const VIDEO_CHUNK_BODY_LIMIT = 8 * 1024 * 1024

/** Global HTTP behaviour, shared by the server and the end-to-end tests. */
export async function setupApp(app: NestFastifyApplication): Promise<void> {
  const config = app.get<AppConfig>(APP_CONFIG)

  app.setGlobalPrefix('api')

  // Uploads arrive as base64, which does not fit the default limit of 1 MB.
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onRoute', (route) => {
      const isProductSave =
        (route.method === 'POST' && route.url === '/api/member-portal/products') ||
        (route.method === 'PUT' && route.url === '/api/member-portal/products/:id')
      if (isProductSave) route.bodyLimit = PRODUCT_BODY_LIMIT
      if (route.method === 'PUT' && route.url === '/api/member-portal/profile')
        route.bodyLimit = PROFILE_BODY_LIMIT
      if (route.method !== 'POST') return
      if (route.url === '/api/media' || route.url === '/api/member-portal/media')
        route.bodyLimit = UPLOAD_BODY_LIMIT
      if (route.url === '/api/media/large/:uploadId/chunk') route.bodyLimit = VIDEO_CHUNK_BODY_LIMIT
      if (route.url === '/api/members/applications') route.bodyLimit = APPLICATION_BODY_LIMIT
    })

  // The content security policy would block the Swagger UI, which only runs outside production.
  await app.register(fastifyHelmet, config.isProduction ? {} : { contentSecurityPolicy: false })
  app.enableCors({
    origin: config.corsOrigins,
    methods: ['HEAD', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE']
  })

  app.useWebSocketAdapter(new ApprovalIoAdapter(app, config.corsOrigins))

  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  app.useGlobalInterceptors(new ResponseInterceptor())
  app.useGlobalFilters(new AllExceptionsFilter())
  app.enableShutdownHooks()

  if (!config.isProduction) {
    const document = new DocumentBuilder().setTitle('CMS API').addBearerAuth().build()
    SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, document))
  }
}
