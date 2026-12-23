import { isDeepStrictEqual } from 'node:util';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import { jsonSchema, shapeErrors } from '../../utils/shape.util.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { ProductDefinition } from '../product-definition/entities/product-definition.entity.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestChatRepository } from '../request-chat/interfaces/request-chat-repository.interface.js';
import { TeamService } from '../team/team.service.js';
import { PRD_SPECS } from './constants/request-prd.constant.js';
import type { Prd, PrdAsk, PrdVersion } from './entities/request-prd.entity.js';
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
  private readonly writings = new Map<string, { startedAt: number; problem?: string }>();

  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly teamService: TeamService,
    private readonly requestChatRepository: RequestChatRepository,
    private readonly requestPrdRepository: RequestPrdRepository,
    private readonly prdWriter: PrdWriter,
  ) {}

  find(requestId: string): RequestPrdResponse {
    this.featureRequestService.find(requestId);
    const prd = this.requestPrdRepository.latest(requestId)?.prd;
    const left = prd ? leftIn(prd) : [];
    const writing = this.writings.get(requestId);
    if (writing?.problem) return { state: 'stopped', problem: writing.problem, prd, left };
    if (writing) return { state: 'writing', writingSince: writing.startedAt, prd, left };
    return { state: !prd ? 'new' : left.length ? 'open' : 'settled', prd, left };
  }

  /** 사람이 화면을 보고 확인하기로 한 규칙의 id예요. 만든 규칙은 맵에도 같은 id로 적혀요. */
  screenRules(): string[] {
    return this.featureRequestService
      .list()
      .flatMap(({ id }) => this.requestPrdRepository.latest(id)?.prd.rules ?? [])
      .filter(({ check }) => check === 'screen')
      .map(({ id }) => id);
  }

  /** 지금까지의 대화를 PRD로 옮겨 적기 시작해요. 앞서 적던 것이 있으면 버려요. */
  rewrite(requestId: string): RequestPrdResponse {
    const request = this.featureRequestService.find(requestId);
    const messages = this.requestChatRepository.messages(requestId);
    if (!messages.length) throw new BadRequestException('아직 나눈 이야기가 없어요.');
    const { lines = [], products = [] } = (this.productDefinitionService.find()?.value ??
      {}) as Partial<ProductDefinition>;
    const prd = this.requestPrdRepository.latest(requestId)?.prd;
    const { policies } = this.teamService.find();
    void this.write({ request, messages, prd, lines, products, policies });
    return this.find(requestId);
  }

  /** 역할이 정한 답을 물음에 붙여요. 답이 없으면 넘기지 않고 대화에서 정할 물음으로 돌려요. */
  settle(requestId: string, askId: string, answer?: string): void {
    const { prd } = this.requestPrdRepository.latest(requestId)!;
    const { question } = prd.asks.find(({ id }) => id === askId)!;
    const next: Prd = answer
      ? { ...prd, asks: prd.asks.map((ask) => (ask.id === askId ? { ...ask, answer } : ask)) }
      : { ...prd, asks: prd.asks.filter(({ id }) => id !== askId), open: [...prd.open, question] };
    this.requestPrdRepository.add(requestId, next);
  }

  forget(requestId: string): void {
    this.writings.delete(requestId);
  }

  private async write(source: PrdSource): Promise<void> {
    const { id } = source.request;
    const writing: { startedAt: number; problem?: string } = { startedAt: Date.now() / 1000 };
    this.writings.set(id, writing);
    try {
      const prd = handed(checked(await this.prdWriter.write(source, SCHEMA)), source);
      if (this.writings.get(id) !== writing) return;
      if (!isDeepStrictEqual(prd, source.prd)) this.requestPrdRepository.add(id, prd);
      this.writings.delete(id);
      const { version } = this.requestPrdRepository.latest(id)!;
      const asks = waitingIn(prd);
      this.written.next({ requestId: id, version, settled: !leftIn(prd).length, asks });
    } catch (error) {
      writing.problem = (error as Error).message;
    }
  }
}

function checked(value: unknown): Prd {
  const errors = shapeErrors(value, PRD_SPECS, 'prd', '$');
  if (errors.length) throw new Error(`PRD의 규격에 맞지 않아요.\n${errors.join('\n')}`);
  const prd = value as Prd;
  for (const [label, items] of [
    ['규칙', prd.rules],
    ['넘긴 물음', prd.asks],
  ] as const) {
    const ids = items.map(({ id }) => id);
    const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (twice.length) throw new Error(`${label}의 id가 겹쳐요: ${twice.join(', ')}`);
  }
  return prd;
}

/** 이미 넘긴 물음은 에이전트가 고치거나 빼지 못하게 그대로 두고 새것만 더해요. 넘길 역할이 없는 물음은 대화에서 정해요. */
function handed(prd: Prd, { prd: last, policies }: PrdSource): Prd {
  const kept = last?.asks ?? [];
  const added = prd.asks.filter(({ id }) => !kept.some((ask) => ask.id === id));
  const known = ({ topic }: PrdAsk): boolean => policies.some(({ id }) => id === topic);
  const unknown = added.filter((ask) => !known(ask)).map(({ question }) => question);
  return { ...prd, asks: [...kept, ...added.filter(known)], open: [...prd.open, ...unknown] };
}

const waitingIn = ({ asks }: Prd): PrdAsk[] => asks.filter(({ answer }) => !answer);

function leftIn(prd: Prd): string[] {
  const { line, product, can, hypothesis, rules, open } = prd;
  return [
    ...(line && product ? [] : ['어느 제품에 들어가는지']),
    ...(can ? [] : ['무엇을 할 수 있게 되는지']),
    ...(hypothesis ? [] : ['왜 만드는지']),
    ...(rules.length ? [] : ['꼭 지켜야 하는 규칙']),
    ...open,
    ...waitingIn(prd).map(({ question }) => `결정을 기다려요: ${question}`),
  ];
}
