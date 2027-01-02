import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { WebhookProcessorService } from './webhook-processor.service.js';

// Polls inside the API process. Several instances can run it at the same time.
@Injectable()
export class WebhookWorker implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(WebhookWorker.name);
  private readonly intervalMs: number;
  private timer?: NodeJS.Timeout;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(
    private readonly processor: WebhookProcessorService,
    config: ConfigService<Env, true>,
  ) {
    this.intervalMs = config.get('WORKER_INTERVAL_MS', { infer: true });
  }

  onApplicationBootstrap() {
    if (this.intervalMs > 0) this.schedule();
  }

  // Lets the current batch finish before the database connection closes.
  async beforeApplicationShutdown() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  // The next run is timed from the end of the last one, so runs never overlap.
  private schedule() {
    this.timer = setTimeout(() => {
      this.running = this.tick();
    }, this.intervalMs);
  }

  private async tick() {
    try {
      await this.processor.processPending();
    } catch (error) {
      this.logger.error(`Webhook worker run failed: ${(error as Error).name}`);
    }
    if (!this.stopped) this.schedule();
  }
}
