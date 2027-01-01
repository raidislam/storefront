import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { type SessionUser, type SupportLogListQuery, supportLogListQuerySchema } from 'contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SupportLogsService } from './support-logs.service.js';

@Controller('support-logs')
export class SupportLogsController {
  constructor(private readonly logs: SupportLogsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @CurrentUser() user: SessionUser,
    @Query({ schema: supportLogListQuerySchema }) query: SupportLogListQuery,
  ) {
    return this.logs.list(user, query);
  }

  @Get(':logId')
  @Header('Cache-Control', 'no-store')
  detail(@CurrentUser() user: SessionUser, @Param('logId') logId: string) {
    return this.logs.detail(user, logId);
  }
}
