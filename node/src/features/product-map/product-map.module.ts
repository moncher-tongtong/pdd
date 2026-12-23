import { Module } from '@nestjs/common';
import { CodeStructureModule } from '../code-structure/code-structure.module.js';
import { ProductDefinitionModule } from '../product-definition/product-definition.module.js';
import { RequestPrdModule } from '../request-prd/request-prd.module.js';
import { ProductMapController } from './product-map.controller.js';
import { ProductMapService } from './product-map.service.js';

/** 받아 둔 제품 정의와 코드 구조로 제품 맵을 계산해 내놓아요. */
@Module({
  imports: [ProductDefinitionModule, CodeStructureModule, RequestPrdModule],
  controllers: [ProductMapController],
  providers: [ProductMapService],
  exports: [ProductMapService],
})
export class ProductMapModule {}
