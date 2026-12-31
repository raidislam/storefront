import { createHmac, timingSafeEqual } from 'node:crypto';

/** Shopify and WooCommerce both send base64(HMAC-SHA256(raw body, secret)). */
export function verifySignature(rawBody: Buffer, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const received = Buffer.from(signature, 'base64');
  return received.length === expected.length && timingSafeEqual(received, expected);
}
