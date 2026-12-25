import { BadRequestException, Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { NamedPlace, Place, ProductDefinition } from './entities/product-definition.entity.js';
import { ProductDefinitionRepository } from './interfaces/product-definition-repository.interface.js';

const PLACES: Record<Place['kind'], string> = { line: '제품군', product: '제품', feature: '기능' };

/** 에이전트에게 어디에 대한 말인지 알려요. */
export const toldPlace = ({ kind, label }: NamedPlace): string => `맵에서 고른 ${PLACES[kind]}: ${label}`;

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

  /** 맵에서 고를 수 있는 자리를 모두 내줘요. 아이디어나 작업을 붙인 뒤의 이름과 같아요. */
  places(): NamedPlace[] {
    const { lines, products, features } = this.items();
    return [
      ...lines.map(({ id }) => this.named({ kind: 'line', id })),
      ...products.map(({ id }) => this.named({ kind: 'product', id })),
      ...features.map(({ id }) => this.named({ kind: 'feature', id })),
    ];
  }

  named({ kind, id }: Place): NamedPlace {
    const { lines, products, features } = this.items();
    const feature = features.find((item) => kind === 'feature' && item.id === id);
    const product = products.find((item) => item.id === (kind === 'product' ? id : feature?.product));
    const line = lines.find((item) => item.id === (kind === 'line' ? id : product?.line));
    const path = [line, product, feature].filter((item) => item !== undefined);
    if (path.at(-1)?.id !== id)
      throw new BadRequestException('기능 맵에서 없어진 위치예요. 다시 골라 주세요.');
    return { kind, id, label: path.map(({ label }) => label).join(' › ') };
  }

  private items(): Pick<ProductDefinition, 'lines' | 'products' | 'features'> {
    const value = this.find()?.value as Partial<ProductDefinition> | undefined;
    return { lines: value?.lines ?? [], products: value?.products ?? [], features: value?.features ?? [] };
  }
}
