import {
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from '../auth/public.decorator.js';
import { WebhooksService } from './webhooks.service.js';

// Signed by the platform instead of a session.
@Public()
@Throttle({ default: { limit: 600, ttl: 60_000 } })
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  @Post('shopify/:storeId')
  @HttpCode(200)
  shopify(
    @Param('storeId') storeId: string,
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-shopify-hmac-sha256') signature?: string,
    @Headers('x-shopify-webhook-id') eventId?: string,
    @Headers('x-shopify-topic') topic?: string,
  ) {
    return this.webhooks.receive({
      storeId,
      platform: 'SHOPIFY',
      rawBody: request.rawBody,
      signature,
      eventId,
      topic,
    });
  }

  @Post('woocommerce/:storeId')
  @HttpCode(200)
  woocommerce(
    @Param('storeId') storeId: string,
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-wc-webhook-signature') signature?: string,
    @Headers('x-wc-webhook-delivery-id') eventId?: string,
    @Headers('x-wc-webhook-topic') topic?: string,
  ) {
    // WooCommerce pings the URL with an unsigned "webhook_id=N" when the webhook
    // is saved. It is acknowledged and nothing is stored.
    if (!signature && /^webhook_id=\d+$/.test(request.rawBody?.toString() ?? '')) {
      return { duplicate: false };
    }
    return this.webhooks.receive({
      storeId,
      platform: 'WOOCOMMERCE',
      rawBody: request.rawBody,
      signature,
      eventId,
      topic,
    });
  }
}
