import { Injectable } from '@nestjs/common';
import type { SecretKind } from '@prisma/client';
import { SecretCipher } from '../crypto/secret-cipher.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Callers must already have checked that the user may manage this store.
@Injectable()
export class StoreSecretsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: SecretCipher,
  ) {}

  async save(storeId: string, kind: SecretKind, value: string): Promise<void> {
    const data = {
      ...this.cipher.encrypt(value, `${storeId}:${kind}`),
      // Never reveal more than a quarter of a short secret.
      keyHint: value.length >= 16 ? value.slice(-4) : '',
    };
    await this.prisma.storeSecret.upsert({
      where: { storeId_kind: { storeId, kind } },
      create: { storeId, kind, ...data },
      update: data,
    });
  }

  async read(storeId: string, kind: SecretKind): Promise<string | null> {
    const row = await this.prisma.storeSecret.findUnique({
      where: { storeId_kind: { storeId, kind } },
    });
    return row ? this.cipher.decrypt(row, `${storeId}:${kind}`) : null;
  }
}
