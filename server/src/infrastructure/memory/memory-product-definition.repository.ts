import { Injectable } from '@nestjs/common';
import { ProductDefinitionRepository } from '../../features/product-definition/interfaces/product-definition-repository.interface.js';

/** 사람이 마지막으로 보낸 제품 정의를 메모리에 들고 있어요. */
@Injectable()
export class MemoryProductDefinitionRepository extends ProductDefinitionRepository {
  private saved?: { value: unknown };

  save(value: unknown): void {
    this.saved = { value };
  }

  find(): { value: unknown } | undefined {
    return this.saved;
  }
}
