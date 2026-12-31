import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { type Platform, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { StoreSecretsService } from '../secrets/store-secrets.service.js';
import { verifySignature } from './signature.js';

// Short while the event is being written, long once it is safely stored.
const CLAIM_TTL_SECONDS = 60;
const SEEN_TTL_SECONDS = 86_400;

export interface IncomingWebhook {
  storeId: string;
  platform: Platform;
  rawBody: Buffer | undefined;
  signature: string | undefined;
  eventId: string | undefined;
  topic: string | undefined;
}

@Injectable()
export class WebhooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly secrets: StoreSecretsService,
  ) {}

  async receive(webhook: IncomingWebhook): Promise<{ duplicate: boolean }> {
    const { storeId, platform, rawBody, signature, eventId, topic } = webhook;
    await this.authenticate(storeId, platform, rawBody, signature);

    if (!eventId || !topic || eventId.length > 200 || topic.length > 200) {
      throw new BadRequestException('Missing webhook headers');
    }

    const key = `webhook:${storeId}:${platform}:${eventId}`;
    if (!(await this.redis.setIfAbsent(key, '1', CLAIM_TTL_SECONDS))) {
      const stored = await this.prisma.webhookEvent.findUnique({
        where: {
          storeId_platform_externalEventId: { storeId, platform, externalEventId: eventId },
        },
        select: { id: true },
      });
      // The first delivery is still being written: ask the sender to retry.
      if (!stored) throw new ServiceUnavailableException('Event is being processed');
      return { duplicate: true };
    }

    try {
      await this.prisma.webhookEvent.create({
        data: { storeId, platform, externalEventId: eventId, topic },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        await this.redis.set(key, '1', SEEN_TTL_SECONDS);
        return { duplicate: true };
      }
      await this.redis.delete(key);
      throw error;
    }
    await this.redis.set(key, '1', SEEN_TTL_SECONDS);
    return { duplicate: false };
  }

  // One answer for every failure, so store ids cannot be probed.
  private async authenticate(
    storeId: string,
    platform: Platform,
    rawBody: Buffer | undefined,
    signature: string | undefined,
  ): Promise<void> {
    if (rawBody && signature) {
      const store = await this.prisma.store.findFirst({
        where: { id: storeId, platform },
        select: { id: true },
      });
      const secret = store ? await this.secrets.read(store.id, 'WEBHOOK_SECRET') : null;
      if (secret && verifySignature(rawBody, signature, secret)) return;
    }
    throw new UnauthorizedException('Invalid webhook signature');
  }
}
