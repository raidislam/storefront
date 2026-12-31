import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { RedisService } from '../redis/redis.service.js';

// Redis holds only a hash of the token, so reading Redis does not give a usable cookie.
const keyFor = (token: string) =>
  `session:${createHash('sha256').update(token).digest('hex')}`;

@Injectable()
export class SessionService {
  readonly ttlSeconds: number;

  constructor(
    private readonly redis: RedisService,
    config: ConfigService<Env, true>,
  ) {
    this.ttlSeconds = config.get('SESSION_TTL_SECONDS', { infer: true });
  }

  async create(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.redis.set(keyFor(token), userId, this.ttlSeconds);
    return token;
  }

  findUserId(token: string): Promise<string | null> {
    return this.redis.get(keyFor(token));
  }

  async destroy(token: string): Promise<void> {
    await this.redis.delete(keyFor(token));
  }
}
