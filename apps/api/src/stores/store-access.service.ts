import { Injectable, NotFoundException } from '@nestjs/common';
import type { SessionUser } from 'contracts';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class StoreAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Call before touching any tenant data. Another owner's store is reported
   * as missing, so ids cannot be probed.
   */
  async requireStore(user: SessionUser, storeId: string) {
    const store = await this.prisma.store.findFirst({
      where: {
        id: storeId,
        ...(user.role === 'SUPERADMIN' ? {} : { ownerId: user.id }),
      },
    });
    if (!store) throw new NotFoundException('Store not found');
    return store;
  }
}
