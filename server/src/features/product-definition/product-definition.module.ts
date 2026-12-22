import { Module } from '@nestjs/common';
import { MemoryModule } from '../../infrastructure/memory/memory.module.js';
import { ProductDefinitionController } from './product-definition.controller.js';
import { ProductDefinitionService } from './product-definition.service.js';

/** 사람이 적은 제품 정의를 받아 두고 다른 기능에 내줘요. */
@Module({
  imports: [MemoryModule],
  controllers: [ProductDefinitionController],
  providers: [ProductDefinitionService],
  exports: [ProductDefinitionService],
})
export class ProductDefinitionModule {}
