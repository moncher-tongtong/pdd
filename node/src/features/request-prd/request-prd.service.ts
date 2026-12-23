import { isDeepStrictEqual } from 'node:util';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import { jsonSchema, shapeErrors } from '../../utils/shape.util.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { ProductDefinition } from '../product-definition/entities/product-definition.entity.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestChatRepository } from '../request-chat/interfaces/request-chat-repository.interface.js';
import { PRD_SPECS } from './constants/request-prd.constant.js';
import type { Prd, PrdVersion } from './entities/request-prd.entity.js';
import { PrdWriter } from './interfaces/prd-writer.interface.js';
import type { PrdSource } from './interfaces/prd-writer.interface.js';
import { RequestPrdRepository } from './interfaces/request-prd-repository.interface.js';
import type { RequestPrdResponse } from './interfaces/request-prd-response.interface.js';

const SCHEMA = jsonSchema(PRD_SPECS, 'prd');

@Injectable()
export class RequestPrdService {
  /** 대화를 옮겨 적을 때마다 알려요. 바뀐 것이 없어도 알려요. */
  readonly written = new Subject<PrdVersion>();

  /** 요청마다 마지막으로 시작한 옮겨 적기예요. 마치면 지우고, 마치지 못하면 까닭을 남겨요. */
  private readonly writings = new Map<string, { problem?: string }>();

  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly requestChatRepository: RequestChatRepository,
    private readonly requestPrdRepository: RequestPrdRepository,
    private readonly prdWriter: PrdWriter,
  ) {}

  find(requestId: string): RequestPrdResponse {
    this.featureRequestService.find(requestId);
    const prd = this.requestPrdRepository.latest(requestId)?.prd;
    const left = prd ? leftIn(prd) : [];
    const writing = this.writings.get(requestId);
    if (writing) {
      return { state: writing.problem ? 'stopped' : 'writing', problem: writing.problem, prd, left };
    }
    return { state: !prd ? 'new' : left.length ? 'open' : 'settled', prd, left };
  }

  /** 지금까지의 대화를 PRD로 옮겨 적기 시작해요. 앞서 적던 것이 있으면 버려요. */
  rewrite(requestId: string): RequestPrdResponse {
    const request = this.featureRequestService.find(requestId);
    const messages = this.requestChatRepository.messages(requestId);
    if (!messages.length) throw new BadRequestException('아직 나눈 이야기가 없어요.');
    const { lines = [], products = [] } = (this.productDefinitionService.find()?.value ??
      {}) as Partial<ProductDefinition>;
    const prd = this.requestPrdRepository.latest(requestId)?.prd;
    void this.write({ request, messages, prd, lines, products });
    return this.find(requestId);
  }

  private async write(source: PrdSource): Promise<void> {
    const { id } = source.request;
    const writing: { problem?: string } = {};
    this.writings.set(id, writing);
    try {
      const prd = checked(await this.prdWriter.write(source, SCHEMA));
      if (this.writings.get(id) !== writing) return;
      if (!isDeepStrictEqual(prd, source.prd)) this.requestPrdRepository.add(id, prd);
      this.writings.delete(id);
      const { version } = this.requestPrdRepository.latest(id)!;
      this.written.next({ requestId: id, version, settled: !leftIn(prd).length });
    } catch (error) {
      writing.problem = (error as Error).message;
    }
  }
}

function checked(value: unknown): Prd {
  const errors = shapeErrors(value, PRD_SPECS, 'prd', '$');
  if (errors.length) throw new Error(`PRD의 규격에 맞지 않아요.\n${errors.join('\n')}`);
  const prd = value as Prd;
  const ids = prd.rules.map((rule) => rule.id);
  const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (twice.length) throw new Error(`규칙의 id가 겹쳐요: ${twice.join(', ')}`);
  return prd;
}

function leftIn({ line, product, can, hypothesis, rules, open }: Prd): string[] {
  return [
    ...(line && product ? [] : ['어느 제품에 들어가는지']),
    ...(can ? [] : ['무엇을 할 수 있게 되는지']),
    ...(hypothesis ? [] : ['왜 만드는지']),
    ...(rules.length ? [] : ['꼭 지켜야 하는 규칙']),
    ...open,
  ];
}
