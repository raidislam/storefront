import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  SessionUser,
  SupportLogDetail,
  SupportLogListQuery,
  SupportLogListResponse,
} from 'contracts';
import { PrismaService } from '../prisma/prisma.service.js';
import { StoreAccessService } from '../stores/store-access.service.js';
import { decodeCursor, encodeCursor } from './cursor.js';

const summaryFields = {
  id: true,
  storeId: true,
  status: true,
  summary: true,
  createdAt: true,
} as const;

@Injectable()
export class SupportLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: StoreAccessService,
  ) {}

  async list(
    user: SessionUser,
    { storeId, status, cursor, limit }: SupportLogListQuery,
  ): Promise<SupportLogListResponse> {
    await this.access.requireStore(user, storeId);
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    if (after === null) throw new BadRequestException('Invalid cursor');

    // One extra row tells whether another page exists.
    const rows = await this.prisma.supportLog.findMany({
      where: {
        storeId,
        status,
        ...(after && {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }),
      },
      select: summaryFields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      items: page.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
      nextCursor: rows.length > limit ? encodeCursor(page[page.length - 1]) : null,
    };
  }

  /**
   * Alert links carry only the log id, so the tenant scope is applied through
   * the store relation. Another owner's log is reported as missing.
   */
  async detail(user: SessionUser, logId: string): Promise<SupportLogDetail> {
    const log = await this.prisma.supportLog.findFirst({
      where: {
        id: logId,
        ...(user.role === 'SUPERADMIN' ? {} : { store: { ownerId: user.id } }),
      },
      select: {
        ...summaryFields,
        platform: true,
        customerMessage: true,
        aiReply: true,
        reason: true,
      },
    });
    if (!log) throw new NotFoundException('Log not found');
    return { ...log, createdAt: log.createdAt.toISOString() };
  }
}
