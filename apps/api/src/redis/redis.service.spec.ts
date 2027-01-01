import type { Redis } from 'ioredis';
import { FakeRedis } from '../../test/support/fake-redis.js';
import { RedisService } from './redis.service.js';

const service = () => new RedisService(new FakeRedis() as unknown as Redis);

describe('RedisService lock', () => {
  it('allows one holder until released', async () => {
    const redis = service();
    const release = await redis.acquireLock('job', 30);
    expect(release).not.toBeNull();
    expect(await redis.acquireLock('job', 30)).toBeNull();
    await release!();
    expect(await redis.acquireLock('job', 30)).not.toBeNull();
  });

  it('does not let an expired holder release the new one', async () => {
    vi.useFakeTimers();
    const redis = service();
    const stale = await redis.acquireLock('job', 1);
    vi.advanceTimersByTime(2000);
    await redis.acquireLock('job', 30);
    await stale!();
    expect(await redis.acquireLock('job', 30)).toBeNull();
    vi.useRealTimers();
  });
});
