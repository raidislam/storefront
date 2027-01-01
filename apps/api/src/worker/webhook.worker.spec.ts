import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { WebhookProcessorService } from './webhook-processor.service.js';
import { WebhookWorker } from './webhook.worker.js';

describe('WebhookWorker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const create = (intervalMs: number, processPending: () => Promise<number>) =>
    new WebhookWorker(
      { processPending } as WebhookProcessorService,
      { get: () => intervalMs } as unknown as ConfigService<Env, true>,
    );

  it('keeps running after a failed run, and stops on shutdown', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('database down')).mockResolvedValue(0);
    const worker = create(100, run);
    worker.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(250);
    expect(run).toHaveBeenCalledTimes(2);

    await worker.beforeApplicationShutdown();
    await vi.advanceTimersByTimeAsync(500);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('does not run when the interval is 0', async () => {
    const run = vi.fn().mockResolvedValue(0);
    create(0, run).onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(run).not.toHaveBeenCalled();
  });
});
