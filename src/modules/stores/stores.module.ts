import { Module } from '@nestjs/common';
import { AdminStoresController } from './admin-stores.controller';
import { StoresRepository } from './stores.repository';
import { StoresService } from './stores.service';

@Module({
  controllers: [AdminStoresController],
  providers: [StoresRepository, StoresService],
  exports: [StoresRepository, StoresService],
})
export class StoresModule {}
