import { Module } from '@nestjs/common';
import { CodeStructureRepository } from '../../features/code-structure/interfaces/code-structure-repository.interface.js';
import { ProductDefinitionRepository } from '../../features/product-definition/interfaces/product-definition-repository.interface.js';
import { MemoryCodeStructureRepository } from './memory-code-structure.repository.js';
import { MemoryProductDefinitionRepository } from './memory-product-definition.repository.js';

/** 받은 것을 메모리에 들고 있어요. 서버를 다시 띄우면 비어 있어요. */
@Module({
  providers: [
    { provide: ProductDefinitionRepository, useClass: MemoryProductDefinitionRepository },
    { provide: CodeStructureRepository, useClass: MemoryCodeStructureRepository },
  ],
  exports: [ProductDefinitionRepository, CodeStructureRepository],
})
export class MemoryModule {}
