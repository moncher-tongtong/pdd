import { Injectable } from '@nestjs/common';
import { merge } from 'rxjs';
import type { Observable } from 'rxjs';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { ProductMapResponse } from './interfaces/product-map-response.interface.js';
import { chart } from './product-map-view.js';

/** 받아 둔 제품 정의와 코드 구조로 제품 맵을 계산하고, 규칙을 어떻게 확인할지는 PRD에서 찾아요. 맵은 들고 있지 않고 물을 때마다 계산해요. */
@Injectable()
export class ProductMapService {
  /** 정의든 구조든 새로 받으면 알려요. 무엇이 바뀌었는지는 싣지 않아요. */
  readonly changes: Observable<void>;

  constructor(
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly codeStructureService: CodeStructureService,
    private readonly requestPrdService: RequestPrdService,
  ) {
    this.changes = merge(productDefinitionService.changes, codeStructureService.changes);
  }

  /** 아직 받지 못한 것이 있으면 맵 없이 무엇을 기다리는지 알려요. */
  charted(): ProductMapResponse {
    const definition = this.productDefinitionService.find();
    const structure = this.codeStructureService.find();
    const waiting = [
      ...(definition ? [] : ['제품 정의를 아직 받지 못했어요. PUT /api/definition으로 보내요']),
      ...(structure ? [] : ['구조를 아직 받지 못했어요. 스캐너가 PUT /api/structure로 보내요']),
    ];
    if (!definition || !structure) return { problems: waiting };
    return chart(definition.value, structure, this.requestPrdService.screenRules());
  }
}
