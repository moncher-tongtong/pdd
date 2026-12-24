import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { ProductDefinitionController } from './product-definition.controller.js';
import { ProductDefinitionService } from './product-definition.service.js';

/** 사람이 적은 제품 정의를 받아 두고 다른 기능에 내줘요. */
@Module({
  imports: [SqliteModule],
  controllers: [ProductDefinitionController],
  providers: [ProductDefinitionService],
  exports: [ProductDefinitionService],
})
export class ProductDefinitionModule {}
