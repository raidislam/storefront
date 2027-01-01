import { Module } from '@nestjs/common';
import { StoresModule } from '../stores/stores.module.js';
import { SupportLogsController } from './support-logs.controller.js';
import { SupportLogsService } from './support-logs.service.js';

@Module({
  imports: [StoresModule],
  controllers: [SupportLogsController],
  providers: [SupportLogsService],
})
export class SupportLogsModule {}
