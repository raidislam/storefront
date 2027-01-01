import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { SecretCipher } from './secret-cipher.js';

const cipher = (version = 1, key = randomBytes(32)) =>
  new SecretCipher(
    new ConfigService({
      ENCRYPTION_KEY: key.toString('base64'),
      ENCRYPTION_KEY_VERSION: version,
    }) as ConfigService<Env, true>,
  );

describe('SecretCipher', () => {
  it('round-trips and uses a new IV every time', () => {
    const subject = cipher();
    const first = subject.encrypt('api-key-value', 'store-a:LLM_API_KEY');
    const second = subject.encrypt('api-key-value', 'store-a:LLM_API_KEY');
    expect(subject.decrypt(first, 'store-a:LLM_API_KEY')).toBe('api-key-value');
    expect(first.iv).not.toEqual(second.iv);
  });

  it('rejects tampering, another context, another key and another version', () => {
    const subject = cipher();
    const secret = subject.encrypt('api-key-value', 'store-a');
    const tampered = { ...secret, ciphertext: new Uint8Array(secret.ciphertext) };
    tampered.ciphertext[0] ^= 1;
    expect(() => subject.decrypt(tampered, 'store-a')).toThrow();
    expect(() => subject.decrypt({ ...secret, authTag: secret.authTag.slice(0, 4) }, 'store-a')).toThrow();
    expect(() => subject.decrypt(secret, 'store-b')).toThrow();
    expect(() => cipher().decrypt(secret, 'store-a')).toThrow();
    expect(() => cipher(2).decrypt(secret, 'store-a')).toThrow('No encryption key for version 1');
  });
});
