import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { FakeRedis } from './fake-redis.js';

export const WEB_ORIGIN = 'http://localhost:3000';

export async function createTestApp(databaseUrl: string) {
  // Set before AppModule is imported, so nothing is taken from a developer's .env.
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    REDIS_URL: 'redis://127.0.0.1:1',
    ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    ENCRYPTION_KEY_VERSION: '1',
    WEB_ORIGIN,
    SESSION_TTL_SECONDS: '600',
    TRUST_PROXY: '1',
    // Tests call the processor themselves.
    WORKER_INTERVAL_MS: '0',
  });
  const { AppModule } = await import('../../src/app.module.js');
  const { configureApp } = await import('../../src/app.setup.js');
  const { REDIS_CLIENT } = await import('../../src/redis/redis.service.js');

  const redis = new FakeRedis();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(REDIS_CLIENT)
    .useValue(redis)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    rawBody: true,
    logger: false,
  });
  configureApp(app);
  await app.init();
  return { app, redis };
}
