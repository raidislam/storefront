import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './support/app.js';

// Needs no database: nothing here reaches it.
const UNUSED_DATABASE = 'postgresql://unused:unused@127.0.0.1:1/unused';

describe('App (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp(UNUSED_DATABASE));
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the public root route with security headers', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('requires a session by default', () =>
    request(app.getHttpServer())
      .get('/auth/me')
      .expect(401, { code: 'UNAUTHORIZED', message: 'Authentication required' }));
});
