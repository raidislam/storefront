import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

export interface EncryptedSecret {
  ciphertext: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
  authTag: Uint8Array<ArrayBuffer>;
  keyVersion: number;
}

@Injectable()
export class SecretCipher {
  private readonly key: Buffer;
  private readonly keyVersion: number;

  constructor(config: ConfigService<Env, true>) {
    this.key = Buffer.from(config.get('ENCRYPTION_KEY', { infer: true }), 'base64');
    this.keyVersion = config.get('ENCRYPTION_KEY_VERSION', { infer: true });
  }

  /** `context` is authenticated too: a row copied to another store will not decrypt. */
  encrypt(plaintext: string, context: string): EncryptedSecret {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, { authTagLength: TAG_BYTES });
    cipher.setAAD(Buffer.from(context));
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return {
      ciphertext: new Uint8Array(ciphertext),
      iv: new Uint8Array(iv),
      authTag: new Uint8Array(cipher.getAuthTag()),
      keyVersion: this.keyVersion,
    };
  }

  decrypt(secret: Omit<EncryptedSecret, 'keyVersion'> & { keyVersion: number }, context: string): string {
    if (secret.keyVersion !== this.keyVersion) {
      throw new Error(`No encryption key for version ${secret.keyVersion}`);
    }
    const decipher = createDecipheriv(ALGORITHM, this.key, secret.iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(secret.authTag);
    return Buffer.concat([decipher.update(secret.ciphertext), decipher.final()]).toString('utf8');
  }
}
