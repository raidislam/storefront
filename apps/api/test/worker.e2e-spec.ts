// Runs against a throwaway local PostgreSQL with the migrations applied:
//   TEST_DATABASE_URL=postgresql://...@127.0.0.1:PORT/DB pnpm --filter api test:e2e
import { randomUUID } from 'node:crypto';
import { type INestApplication, Logger } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  MAX_ATTEMPTS,
  WebhookProcessorService,
} from '../src/worker/webhook-processor.service.js';
import { createTestApp } from './support/app.js';

const url = process.env.TEST_DATABASE_URL;
if (url && !['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
  throw new Error('TEST_DATABASE_URL must point at a local database');
}

describe.skipIf(!url)('Webhook worker (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let worker: WebhookProcessorService;
  const run = randomUUID().slice(0, 8);
  let ownerId: string;
  let onId: string;
  let offId: string;

  const addEvent = async (storeId: string, topic: string) => {
    const event = await prisma.webhookEvent.create({
      data: { storeId, platform: 'SHOPIFY', externalEventId: randomUUID(), topic },
    });
    return { id: event.id, storeId };
  };
  const eventOf = ({ id }: { id: string }) =>
    prisma.webhookEvent.findUniqueOrThrow({ where: { id } });
  const logsOf = (storeId: string) => prisma.supportLog.findMany({ where: { storeId } });

  beforeAll(async () => {
    ({ app } = await createTestApp(url!));
    prisma = app.get(PrismaService);
    worker = app.get(WebhookProcessorService);
    const owner = await prisma.user.create({
      data: { email: `worker-${run}@example.com`, passwordHash: 'unused' },
    });
    ownerId = owner.id;
    const store = (name: string, isActive: boolean) =>
      prisma.store.create({
        data: {
          ownerId,
          name,
          platform: 'SHOPIFY',
          domain: `${name}-${run}.example.com`,
          isActive,
        },
      });
    onId = (await store('on', true)).id;
    offId = (await store('off', false)).id;
  });

  beforeEach(async () => {
    const storeId = { in: [onId, offId] };
    await prisma.webhookEvent.deleteMany({ where: { storeId } });
    await prisma.supportLog.deleteMany({ where: { storeId } });
  });

  afterAll(async () => {
    await prisma.store.deleteMany({ where: { id: { in: [onId, offId] } } });
    await prisma.user.deleteMany({ where: { id: ownerId } });
    await app.close();
  });

  it('skips every event of a store whose Kill Switch is off', async () => {
    const event = await addEvent(offId, 'cart.abandoned');
    await worker.processPending();
    expect(await eventOf(event)).toMatchObject({ status: 'SKIPPED' });
    expect((await eventOf(event)).processedAt).not.toBeNull();
    expect(await logsOf(offId)).toMatchObject([
      { status: 'SKIPPED', reason: 'Kill Switch is off' },
    ]);
  });

  it.each([
    ['cart.abandoned', 'Abandoned cart received'],
    ['order.paid', 'Paid order received'],
    ['orders/paid', 'Paid order received'],
  ])('records a trace for %s', async (topic, summary) => {
    const event = await addEvent(onId, topic);
    await worker.processPending();
    expect(await eventOf(event)).toMatchObject({ status: 'PROCESSED' });
    expect(await logsOf(onId)).toMatchObject([{ status: 'SKIPPED', summary }]);
  });

  it('skips an unhandled topic without writing to the owner’s log', async () => {
    const event = await addEvent(onId, 'products/update');
    await worker.processPending();
    expect(await eventOf(event)).toMatchObject({ status: 'SKIPPED' });
    expect(await logsOf(onId)).toEqual([]);
  });

  it('handles an event once when several workers claim it together', async () => {
    const event = await addEvent(onId, 'order.paid');
    const results = await Promise.all(Array.from({ length: 5 }, () => worker.process(event)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await logsOf(onId)).toHaveLength(1);
    expect(await worker.process(event)).toBe(false);
  });

  it('will not process an event under another store id', async () => {
    const event = await addEvent(onId, 'order.paid');
    expect(await worker.process({ id: event.id, storeId: offId })).toBe(false);
    expect(await eventOf(event)).toMatchObject({ status: 'PENDING' });
  });

  it('retries a failing event, then marks it FAILED', async () => {
    const event = await addEvent(onId, 'order.paid');
    // A row already holding the trace id makes the insert fail.
    await prisma.supportLog.create({
      data: {
        id: `webhook-${event.id}`,
        storeId: offId,
        platform: 'SHOPIFY',
        status: 'RESOLVED',
        summary: 'blocker',
      },
    });
    await worker.processPending();
    expect(await eventOf(event)).toMatchObject({
      status: 'PENDING',
      attempts: 1,
      processedAt: null,
    });

    await prisma.webhookEvent.update({
      where: { id: event.id },
      data: { attempts: MAX_ATTEMPTS - 1 },
    });
    await prisma.supportLog.deleteMany({ where: { storeId: offId } });
    const failing = vi
      .spyOn(worker, 'process')
      .mockRejectedValueOnce(new Error('postgresql://user:hunter2@db/x'));
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    await worker.processPending();

    expect(await eventOf(event)).toMatchObject({ status: 'FAILED', attempts: MAX_ATTEMPTS });
    expect(await logsOf(onId)).toMatchObject([{ status: 'FAILED' }]);
    expect(logged.mock.calls.join()).toContain(event.id);
    expect(logged.mock.calls.join()).not.toContain('hunter2');
    failing.mockRestore();
    logged.mockRestore();
  });
});
