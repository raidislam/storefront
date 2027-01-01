import { Module } from '@nestjs/common';
import { WebhookProcessorService } from './webhook-processor.service.js';
import { WebhookWorker } from './webhook.worker.js';

@Module({ providers: [WebhookProcessorService, WebhookWorker] })
export class WorkerModule {}
