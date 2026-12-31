import { Injectable, Logger } from '@nestjs/common';
import type { SessionUser, Store, UpdateKillSwitchRequest } from 'contracts';
import { PrismaService } from '../prisma/prisma.service.js';
import { StoreAccessService } from './store-access.service.js';

// The columns in the shared Store contract; nothing else leaves the API.
const storeFields = {
  id: true,
  name: true,
  platform: true,
  isActive: true,
  aiEnabled: true,
} as const;

@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: StoreAccessService,
  ) {}

  list(user: SessionUser): Promise<Store[]> {
    return this.prisma.store.findMany({
      where: user.role === 'SUPERADMIN' ? {} : { ownerId: user.id },
      select: storeFields,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async updateKillSwitch(
    user: SessionUser,
    storeId: string,
    changes: UpdateKillSwitchRequest,
  ): Promise<Store> {
    await this.access.requireStore(user, storeId);
    const store = await this.prisma.store.update({
      where: { id: storeId },
      data: { isActive: changes.isActive, aiEnabled: changes.aiEnabled },
      select: storeFields,
    });
    this.logger.log(
      `Kill Switch changed: store=${storeId} user=${user.id} isActive=${store.isActive} aiEnabled=${store.aiEnabled}`,
    );
    return store;
  }
}
