import { Module } from '@nestjs/common';
import { StoreAccessService } from './store-access.service.js';
import { StoresController } from './stores.controller.js';
import { StoresService } from './stores.service.js';

@Module({
  controllers: [StoresController],
  providers: [StoreAccessService, StoresService],
  exports: [StoreAccessService],
})
export class StoresModule {}
