// Runs against a throwaway local PostgreSQL with the migrations applied:
//   TEST_DATABASE_URL=postgresql://...@127.0.0.1:PORT/DB pnpm --filter api test:e2e
import { createHmac, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { StoreSecretsService } from '../src/secrets/store-secrets.service.js';
import { StoreAccessService } from '../src/stores/store-access.service.js';
import { createTestApp, WEB_ORIGIN } from './support/app.js';
import type { FakeRedis } from './support/fake-redis.js';

const url = process.env.TEST_DATABASE_URL;
if (url && !['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('TEST_DATABASE_URL must point at a local database');
}

describe.skipIf(!url)('Security core (e2e)', () => {
  let app: INestApplication;
  let redis: FakeRedis;
  let prisma: PrismaService;
  const run = randomUUID().slice(0, 8);
  const email = `owner-${run}@example.com`;
  const password = 'correct horse battery';
  const secret = 'whsec_test_0123456789';
  let ownerId: string;
  let storeId: string;
  let otherStoreId: string;
  let ip = 0;

  const http = () => request(app.getHttpServer());
  // A new client address each time keeps the login limit out of unrelated tests.
  const login = (body: object, from = `10.0.0.${++ip}`) =>
    http().post('/auth/login').set('X-Forwarded-For', from).send(body);
  const sign = (body: string) => createHmac('sha256', secret).update(body).digest('base64');

  beforeAll(async () => {
    ({ app, redis } = await createTestApp(url!));
    prisma = app.get(PrismaService);
    const passwordHash = await argon2.hash(password);
    const owner = await prisma.user.create({ data: { email, passwordHash } });
    const other = await prisma.user.create({
      data: { email: `other-${run}@example.com`, passwordHash },
    });
    ownerId = owner.id;
    const store = (userId: string, name: string) =>
      prisma.store.create({
        data: { ownerId: userId, name, platform: 'SHOPIFY', domain: `${name}-${run}.example.com` },
      });
    storeId = (await store(owner.id, 'mine')).id;
    otherStoreId = (await store(other.id, 'theirs')).id;
    await app.get(StoreSecretsService).save(storeId, 'WEBHOOK_SECRET', secret);
  });

  afterAll(async () => {
    await prisma.store.deleteMany({ where: { id: { in: [storeId, otherStoreId] } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${run}@example.com` } } });
    await app.close();
  });

  describe('login', () => {
    it('sets an HttpOnly cookie that opens /auth/me until logout', async () => {
      const response = await login({ email: email.toUpperCase(), password }).expect(200);
      expect(response.body).toEqual({ id: ownerId, email, role: 'STORE_OWNER' });
      const cookie = response.headers['set-cookie'][0];
      expect(cookie).toMatch(/^sf_session=.+; Max-Age=600; Path=\/; .*HttpOnly; SameSite=Lax$/);

      const token = cookie.split(';')[0];
      expect(redis.keys().join()).not.toContain(token.split('=')[1]);
      await http().get('/auth/me').set('Cookie', token).expect(200);
      await http().post('/auth/logout').set('Cookie', token).expect(204);
      await http().get('/auth/me').set('Cookie', token).expect(401);
    });

    it('answers a wrong password and an unknown email identically', async () => {
      const wrong = await login({ email, password: 'nope' }).expect(401);
      const unknown = await login({ email: 'nobody@example.com', password }).expect(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('rejects a body outside the contract', async () => {
      const response = await login({ email, password, role: 'SUPERADMIN' }).expect(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('rejects a sign-in posted from another origin', () =>
      login({ email, password }).set('Origin', 'https://evil.example').expect(403));

    it('allows the web app origin with credentials', async () => {
      const response = await login({ email, password }).set('Origin', WEB_ORIGIN).expect(200);
      expect(response.headers['access-control-allow-origin']).toBe(WEB_ORIGIN);
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('limits attempts per client address', async () => {
      const attempt = () => login({ email, password: 'nope' }, '10.9.9.9');
      for (let i = 0; i < 5; i++) await attempt().expect(401);
      const blocked = await attempt().expect(429);
      expect(blocked.body.code).toBe('RATE_LIMITED');
    });
  });

  describe('tenant isolation', () => {
    it('hides another owner’s store', async () => {
      const access = app.get(StoreAccessService);
      const user = { id: ownerId, email, role: 'STORE_OWNER' as const };
      await expect(access.requireStore(user, storeId)).resolves.toMatchObject({ id: storeId });
      await expect(access.requireStore(user, otherStoreId)).rejects.toThrow('Store not found');
    });

    it('will not decrypt a secret copied to another store', async () => {
      const row = await prisma.storeSecret.findFirstOrThrow({ where: { storeId } });
      expect(Buffer.from(row.ciphertext).toString()).not.toContain(secret);
      const { id: _id, createdAt: _c, updatedAt: _u, ...copy } = row;
      await prisma.storeSecret.create({ data: { ...copy, storeId: otherStoreId } });
      await expect(app.get(StoreSecretsService).read(otherStoreId, 'WEBHOOK_SECRET')).rejects.toThrow();
      await prisma.storeSecret.deleteMany({ where: { storeId: otherStoreId } });
    });
  });

  describe('stores API', () => {
    let cookie: string;
    const patch = (id: string, body: object) =>
      http().patch(`/stores/${id}/kill-switch`).set('Cookie', cookie).set('Origin', WEB_ORIGIN).send(body);

    beforeAll(async () => {
      const response = await login({ email, password }).expect(200);
      cookie = response.headers['set-cookie'][0].split(';')[0];
    });

    it('requires a session', () => http().get('/stores').expect(401));

    it('lists only the signed-in owner’s stores, without internal fields', async () => {
      const response = await http().get('/stores').set('Cookie', cookie).expect(200);
      expect(response.body).toEqual([
        { id: storeId, name: 'mine', platform: 'SHOPIFY', isActive: false, aiEnabled: false },
      ]);
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('changes only the switch that was sent', async () => {
      const response = await patch(storeId, { aiEnabled: true }).expect(200);
      expect(response.body).toMatchObject({ isActive: false, aiEnabled: true });
    });

    it('does not let an owner switch another owner’s store', async () => {
      await patch(otherStoreId, { isActive: true }).expect(404);
      const other = await prisma.store.findUniqueOrThrow({ where: { id: otherStoreId } });
      expect(other.isActive).toBe(false);
    });

    it('rejects an empty or unknown change', async () => {
      await patch(storeId, {}).expect(400);
      await patch(storeId, { ownerId: 'someone' }).expect(400);
    });
  });

  describe('support logs API', () => {
    let cookie: string;
    const get = (path: string) => http().get(path).set('Cookie', cookie);
    const ids = (body: { items: { id: string }[] }) => body.items.map((item) => item.id);

    beforeAll(async () => {
      const response = await login({ email, password }).expect(200);
      cookie = response.headers['set-cookie'][0].split(';')[0];
      // Two rows share a timestamp, so paging must fall back to the id.
      const row = (id: string, target: string, second: number, status: 'SKIPPED' | 'FAILED') => ({
        id: `${run}-${id}`,
        storeId: target,
        platform: 'SHOPIFY' as const,
        status,
        summary: id,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, second)),
      });
      await prisma.supportLog.createMany({
        data: [
          row('a', storeId, 1, 'SKIPPED'),
          row('b', storeId, 2, 'FAILED'),
          row('c', storeId, 2, 'SKIPPED'),
          row('x', otherStoreId, 3, 'SKIPPED'),
        ],
      });
    });

    it('requires a session', () => http().get(`/support-logs?storeId=${storeId}`).expect(401));

    it('pages newest first without repeating or losing rows', async () => {
      const first = await get(`/support-logs?storeId=${storeId}&limit=2`).expect(200);
      expect(ids(first.body)).toEqual([`${run}-c`, `${run}-b`]);
      expect(first.headers['cache-control']).toBe('no-store');
      const rest = await get(
        `/support-logs?storeId=${storeId}&limit=2&cursor=${first.body.nextCursor}`,
      ).expect(200);
      expect(ids(rest.body)).toEqual([`${run}-a`]);
      expect(rest.body.nextCursor).toBeNull();
    });

    it('filters by status', async () => {
      const response = await get(`/support-logs?storeId=${storeId}&status=FAILED`).expect(200);
      expect(ids(response.body)).toEqual([`${run}-b`]);
    });

    it('returns one log with its detail fields', async () => {
      const response = await get(`/support-logs/${run}-a`).expect(200);
      expect(response.body).toEqual({
        id: `${run}-a`,
        storeId,
        platform: 'SHOPIFY',
        status: 'SKIPPED',
        summary: 'a',
        customerMessage: null,
        aiReply: null,
        reason: null,
        createdAt: '2026-01-01T00:00:01.000Z',
      });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('hides another owner’s logs', async () => {
      await get(`/support-logs?storeId=${otherStoreId}`).expect(404);
      const theirs = await get(`/support-logs/${run}-x`).expect(404);
      const missing = await get('/support-logs/no-such-log').expect(404);
      expect(theirs.body).toEqual(missing.body);
    });

    it('rejects a query outside the contract', async () => {
      await get('/support-logs').expect(400);
      await get(`/support-logs?storeId=${storeId}&limit=101`).expect(400);
      await get(`/support-logs?storeId=${storeId}&status=OPEN`).expect(400);
      await get(`/support-logs?storeId=${storeId}&cursor=nonsense`).expect(400);
    });
  });

  describe('webhooks', () => {
    // Spacing is deliberate: the signature must cover the exact bytes sent.
    const body = '{ "id": 1,   "total": "10.00" }';
    const deliver = (target: string, eventId: string, signature = sign(body)) =>
      http()
        .post(`/webhooks/shopify/${target}`)
        .set('Content-Type', 'application/json')
        .set('X-Shopify-Hmac-Sha256', signature)
        .set('X-Shopify-Webhook-Id', eventId)
        .set('X-Shopify-Topic', 'orders/create')
        .send(body);
    const count = () => prisma.webhookEvent.count({ where: { storeId } });

    it('stores a signed event once', async () => {
      await deliver(storeId, 'evt-1').expect(200, { duplicate: false });
      await deliver(storeId, 'evt-1').expect(200, { duplicate: true });
      expect(await count()).toBe(1);
    });

    it('still detects a duplicate after Redis forgets it', async () => {
      await redis.del(`webhook:${storeId}:SHOPIFY:evt-1`);
      await deliver(storeId, 'evt-1').expect(200, { duplicate: true });
      expect(await count()).toBe(1);
    });

    it('stores one row for simultaneous deliveries', async () => {
      const results = await Promise.all([1, 2, 3, 4].map(() => deliver(storeId, 'evt-2')));
      expect(results.filter((r) => r.body.duplicate === false)).toHaveLength(1);
      expect(results.every((r) => r.status === 200 || r.status === 503)).toBe(true);
      expect(await count()).toBe(2);
    });

    it('gives the same 401 for a bad signature and an unknown store', async () => {
      const bad = await deliver(storeId, 'evt-3', sign('{}')).expect(401);
      const unknown = await deliver('no-such-store', 'evt-3').expect(401);
      const noSecret = await deliver(otherStoreId, 'evt-3').expect(401);
      expect(unknown.body).toEqual(bad.body);
      expect(noSecret.body).toEqual(bad.body);
    });

    it('does not accept a Shopify store on the WooCommerce route', () =>
      http()
        .post(`/webhooks/woocommerce/${storeId}`)
        .set('Content-Type', 'application/json')
        .set('X-WC-Webhook-Signature', sign(body))
        .set('X-WC-Webhook-Delivery-ID', 'evt-4')
        .set('X-WC-Webhook-Topic', 'order.created')
        .send(body)
        .expect(401));

    it('acknowledges the WooCommerce ping without storing it', async () => {
      await http().post(`/webhooks/woocommerce/${storeId}`).type('form').send('webhook_id=5').expect(200);
      expect(await count()).toBe(2);
    });
  });
});
