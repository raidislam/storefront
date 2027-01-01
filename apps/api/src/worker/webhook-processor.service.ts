import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, SupportLogStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { traceFor } from './routes.js';

const BATCH_SIZE = 20;
export const MAX_ATTEMPTS = 3;

interface PendingEvent {
  id: string;
  storeId: string;
}

@Injectable()
export class WebhookProcessorService {
  private readonly logger = new Logger(WebhookProcessorService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Handles one batch and returns how many events this call finished. */
  async processPending(): Promise<number> {
    // The queue is read across stores; every later query is scoped by storeId.
    const events = await this.prisma.webhookEvent.findMany({
      where: { status: 'PENDING' },
      select: { id: true, storeId: true },
      // Events that already failed wait behind fresh ones.
      orderBy: [{ attempts: 'asc' }, { receivedAt: 'asc' }],
      take: BATCH_SIZE,
    });
    let finished = 0;
    for (const event of events) {
      try {
        if (await this.process(event)) finished++;
      } catch (error) {
        await this.recordFailure(event, error);
      }
    }
    return finished;
  }

  /**
   * Claim, Kill Switch check and trace share one transaction. A second worker
   * waits on the row lock, then finds the event no longer PENDING. A crash rolls
   * everything back, so no event is left half claimed. Sending messages later
   * will need its own guard: a send cannot be rolled back.
   */
  process({ id, storeId }: PendingEvent): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.webhookEvent.updateMany({
        where: { id, storeId, status: 'PENDING' },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });
      if (claim.count === 0) return false;

      const event = await tx.webhookEvent.findFirstOrThrow({
        where: { id, storeId },
        select: { platform: true, topic: true, store: { select: { isActive: true } } },
      });
      const skip = () =>
        tx.webhookEvent.updateMany({ where: { id, storeId }, data: { status: 'SKIPPED' } });

      if (!event.store.isActive) {
        await skip();
        await this.writeLog(tx, { id, storeId }, event.platform, 'SKIPPED', {
          summary: 'Event skipped',
          reason: 'Kill Switch is off',
        });
        return true;
      }

      const trace = traceFor(event.topic);
      // Topics nobody handles stay out of the owner's log.
      if (!trace) await skip();
      else await this.writeLog(tx, { id, storeId }, event.platform, 'SKIPPED', trace);
      return true;
    });
  }

  private async recordFailure({ id, storeId }: PendingEvent, error: unknown) {
    // Only the error type and code: messages can quote queries or connection strings.
    const { name, code } = (error ?? {}) as { name?: string; code?: string };
    this.logger.error(
      `Webhook processing failed: event=${id} store=${storeId} error=${name ?? 'unknown'} code=${code ?? '-'}`,
    );
    try {
      await this.prisma.$transaction(async (tx) => {
        const counted = await tx.webhookEvent.updateMany({
          where: { id, storeId, status: 'PENDING' },
          data: { attempts: { increment: 1 } },
        });
        if (counted.count === 0) return;
        const event = await tx.webhookEvent.findFirstOrThrow({
          where: { id, storeId },
          select: { platform: true, attempts: true },
        });
        if (event.attempts < MAX_ATTEMPTS) return;
        await tx.webhookEvent.updateMany({
          where: { id, storeId },
          data: { status: 'FAILED', processedAt: new Date() },
        });
        await this.writeLog(tx, { id, storeId }, event.platform, 'FAILED', {
          summary: 'Event could not be processed',
          reason: `Gave up after ${MAX_ATTEMPTS} attempts`,
        });
      });
    } catch {
      // The event stays PENDING and is picked up again.
      this.logger.error(`Could not record the failure: event=${id} store=${storeId}`);
    }
  }

  private writeLog(
    tx: Prisma.TransactionClient,
    { id, storeId }: PendingEvent,
    platform: 'SHOPIFY' | 'WOOCOMMERCE',
    status: SupportLogStatus,
    trace: { summary: string; reason: string },
  ) {
    // The id comes from the event, so the database also refuses a second trace.
    return tx.supportLog.create({
      data: { id: `webhook-${id}`, storeId, platform, status, ...trace },
    });
  }
}
