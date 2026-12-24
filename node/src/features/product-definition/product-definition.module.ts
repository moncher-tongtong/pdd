import { Module } from '@nestjs/common';
import { SqliteModule } from '../../infrastructure/sqlite/sqlite.module.js';
import { ProductDefinitionService } from './product-definition.service.js';

/** 사람이 적은 제품 정의를 받아 두고 다른 기능에 내줘요. */
@Module({
  imports: [SqliteModule],
  providers: [ProductDefinitionService],
  exports: [ProductDefinitionService],
})
export class ProductDefinitionModule {}
