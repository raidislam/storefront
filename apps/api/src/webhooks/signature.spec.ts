import { createHmac } from 'node:crypto';
import { verifySignature } from './signature.js';

const body = Buffer.from('{"id":1}');
const signature = createHmac('sha256', 'secret').update(body).digest('base64');

it('accepts only the exact body and secret', () => {
  expect(verifySignature(body, signature, 'secret')).toBe(true);
  expect(verifySignature(Buffer.from('{"id":2}'), signature, 'secret')).toBe(false);
  expect(verifySignature(body, signature, 'other')).toBe(false);
  expect(verifySignature(body, 'short', 'secret')).toBe(false);
});
