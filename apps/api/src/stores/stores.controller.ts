import { Body, Controller, Get, Header, Param, Patch } from '@nestjs/common';
import {
  type SessionUser,
  type UpdateKillSwitchRequest,
  updateKillSwitchRequestSchema,
} from 'contracts';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { StoresService } from './stores.service.js';

@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentUser() user: SessionUser) {
    return this.stores.list(user);
  }

  @Patch(':storeId/kill-switch')
  updateKillSwitch(
    @CurrentUser() user: SessionUser,
    @Param('storeId') storeId: string,
    @Body({ schema: updateKillSwitchRequestSchema }) body: UpdateKillSwitchRequest,
  ) {
    return this.stores.updateKillSwitch(user, storeId, body);
  }
}
