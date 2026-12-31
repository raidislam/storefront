import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Redis } from 'ioredis';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

// Deletes the lock only when it still belongs to the caller.
const RELEASE_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {
    client.on?.('error', (error: Error) =>
      this.logger.error(`Redis error: ${error.message}`),
    );
  }

  get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.client.set(key, value, 'EX', ttlSeconds);
  }

  /** SET NX: true only for the first caller until the key expires. */
  async setIfAbsent(key: string, value: string, ttlSeconds: number): Promise<boolean> {
    return (await this.client.set(key, value, 'EX', ttlSeconds, 'NX')) === 'OK';
  }

  async delete(key: string): Promise<void> {
    await this.client.del(key);
  }

  /** Returns a release function, or null when someone else holds the lock. */
  async acquireLock(
    name: string,
    ttlSeconds: number,
  ): Promise<(() => Promise<void>) | null> {
    const key = `lock:${name}`;
    const owner = randomUUID();
    if (!(await this.setIfAbsent(key, owner, ttlSeconds))) return null;
    return async () => {
      await this.client.eval(RELEASE_SCRIPT, 1, key, owner);
    };
  }

  onModuleDestroy() {
    this.client.disconnect();
  }
}
