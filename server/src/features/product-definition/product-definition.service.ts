import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import { ProductDefinitionRepository } from './interfaces/product-definition-repository.interface.js';

/** 사람이 적은 제품 정의를 받아 두고 내줘요. */
@Injectable()
export class ProductDefinitionService {
  /** 새 정의를 받으면 알려요. */
  readonly changes = new Subject<void>();

  constructor(private readonly productDefinitionRepository: ProductDefinitionRepository) {}

  /** 깨진 정의도 받아 둬요. 무엇이 틀렸는지는 맵을 계산할 때 문제로 나와요. */
  receive(value: unknown): void {
    this.productDefinitionRepository.save(value);
    this.changes.next();
  }

  /** 아직 받지 못했으면 없어요. */
  find(): { value: unknown } | undefined {
    return this.productDefinitionRepository.find();
  }
}
