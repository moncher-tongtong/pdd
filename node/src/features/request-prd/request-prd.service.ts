import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { WatchedMap } from '../../utils/watched-map.util.js';
import { jsonSchema, shapeErrors, tidied } from '../../utils/shape.util.js';
import { acting } from '../account/account.service.js';
import { AgentService } from '../agent/agent.service.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type {
  NamedPlace,
  ProductDefinition,
} from '../product-definition/entities/product-definition.entity.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestChatRepository } from '../request-chat/interfaces/request-chat-repository.interface.js';
import type { Policy } from '../team/entities/team.entity.js';
import { heldBy, TeamService } from '../team/team.service.js';
import { PRD_SPECS } from './constants/request-prd.constant.js';
import type {
  BuildAsk,
  Prd,
  PrdAsk,
  PrdEdit,
  PrdVersion,
  ScreenRule,
} from './entities/request-prd.entity.js';
import type { PrdSource } from './interfaces/prd-writer.interface.js';
import { RequestPrdRepository } from './interfaces/request-prd-repository.interface.js';
import type { PrdResponse, RequestPrdResponse } from './interfaces/request-prd-response.interface.js';

const SCHEMA = jsonSchema(PRD_SPECS, 'prd');

@Injectable()
export class RequestPrdService implements OnModuleDestroy {
  /** 대화를 옮겨 적을 때마다 알려요. 바뀐 것이 없어도 알려요. */
  readonly written = new Subject<PrdVersion>();

  /** 옮겨 적기를 시작하거나 마치면 알려요. */
  readonly changes = new Subject<void>();

  /** 요청마다 마지막으로 시작한 옮겨 적기예요. 마치면 지우고, 마치지 못하면 까닭을 남겨요. */
  private readonly writings = new WatchedMap<
    string,
    { startedAt: number; problem?: string; stoppedAt?: number }
  >(() => this.changes.next());
  private readonly closed = new AbortController();

  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly teamService: TeamService,
    private readonly requestChatRepository: RequestChatRepository,
    private readonly requestPrdRepository: RequestPrdRepository,
    private readonly agentService: AgentService,
  ) {}

  find(requestId: string): RequestPrdResponse {
    return { ...this.standing(requestId), locked: this.locked(requestId) };
  }

  /** 누가 보든 같은 것이에요. 서버가 스스로 하는 일은 보는 사람이 없어서 이것을 읽어요. */
  standing(requestId: string): Omit<RequestPrdResponse, 'locked'> {
    this.featureRequestService.find(requestId);
    const { prd, version } = this.requestPrdRepository.latest(requestId) ?? {};
    const left = prd ? leftIn(prd) : [];
    const waiting = prd ? handedIn(prd) : [];
    const told = { prd: prd && shown(prd), version, left, waiting };
    const writing = this.writings.get(requestId);
    if (writing?.problem) return { state: 'stopped', problem: writing.problem, ...told };
    if (writing) return { state: 'writing', writingSince: writing.startedAt, ...told };
    if (this.requestPrdRepository.isWriting(requestId))
      return { state: 'stopped', problem: '대화를 PRD에 모두 반영하지 못했어요.', ...told };
    return { state: !prd ? 'new' : isSettled(prd) ? 'settled' : 'open', ...told };
  }

  /** 마지막으로 적은 그대로예요. 화면에 보여 주려고 붙인 것이 없어서 에이전트에게 줘요. */
  latest(requestId: string): Prd | undefined {
    return this.requestPrdRepository.latest(requestId)?.prd;
  }

  /** 옮겨 적기를 마치지 못하고 멈춘 때예요. 서버를 다시 띄우면 언제 멈췄는지 몰라요. */
  stoppedAt(requestId: string): number | undefined {
    return this.writings.get(requestId)?.stoppedAt;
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
    this.begin(requestId, this.teamService.find().me);
    return this.find(requestId);
  }

  /** `rewrite`와 같지만 누가 보는지 묻지 않아요. 서버가 `person`이 받은 답을 마치고 스스로 불러요. */
  begin(requestId: string, person: string): void {
    const request = this.featureRequestService.find(requestId);
    const messages = this.teamService.named(this.requestChatRepository.messages(requestId));
    if (!messages.length) throw new BadRequestException('아직 나눈 대화가 없어요.');
    const {
      lines = [],
      products = [],
      rules = [],
    } = (this.productDefinitionService.find()?.value ?? {}) as Partial<ProductDefinition>;
    const kept = rules.map(({ id, text }) => ({ id, text }));
    const prd = this.requestPrdRepository.latest(requestId)?.prd;
    const { policies } = this.teamService.team();
    const source = { request, messages, prd, lines, products, rules: kept, policies };
    acting.exit(() => void this.write(source, person));
  }

  /** 사람이 바로 고친 것을 적어요. 에이전트가 적은 것과 똑같이 확정을 다시 받아요. */
  edit(requestId: string, form: unknown): RequestPrdResponse {
    const { locked } = this.find(requestId);
    if (locked) throw new ConflictException(locked);
    const filled = tidied(form);
    const errors = shapeErrors(filled, PRD_SPECS, 'edit', '$');
    if (errors.length) throw new BadRequestException(errors);
    const { version, rules, ...edited } = filled as PrdEdit;
    const last = this.requestPrdRepository.latest(requestId);
    if (last?.version !== version)
      throw new ConflictException('수정하는 사이에 PRD가 바뀌었어요. 바뀐 PRD를 보고 다시 수정해 주세요.');
    const { can: _can, hypothesis: _hypothesis, uncounted: _uncounted, ...kept } = last.prd;
    const named = rules.map((rule) => ({ id: `rule-${randomUUID().slice(0, 8)}`, ...rule }));
    this.keep(requestId, { ...kept, ...edited, rules: named });
    return this.find(requestId);
  }

  /** 구현하다 막힌 물음을 붙여요. 확정한 내용은 바뀌지 않아서 더 정할 것으로 치지 않아요. */
  ask(requestId: string, asked: BuildAsk): PrdAsk {
    const { prd } = this.requestPrdRepository.latest(requestId)!;
    const ask: PrdAsk = { ...asked, id: `build-${randomUUID().slice(0, 8)}`, fromBuild: true };
    this.requestPrdRepository.add(requestId, { ...prd, asks: [...prd.asks, ask] });
    return ask;
  }

  /** 사람이 정한 답을 물음에 붙여요. 답이 없으면 넘기지 않고 대화에서 정할 물음으로 돌려요. */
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

  onModuleDestroy(): void {
    this.closed.abort();
  }

  private async write(source: PrdSource, person: string): Promise<void> {
    const { id } = source.request;
    const writing = { startedAt: Date.now() / 1000 };
    this.writings.set(id, writing);
    this.requestPrdRepository.beginWriting(id);
    try {
      const { worker } = this.agentService.chosen('prd', person);
      const prd = checked(tidied(await worker.write(source, SCHEMA, this.closed.signal)));
      if (this.writings.get(id) !== writing) return;
      this.writings.delete(id);
      this.requestPrdRepository.endWriting(id);
      this.keep(id, handed(prd, this.requestPrdRepository.latest(id)?.prd.asks ?? [], source.policies));
    } catch (error) {
      if (this.writings.get(id) === writing)
        this.writings.set(id, {
          ...writing,
          problem: (error as Error).message,
          stoppedAt: Date.now() / 1000,
        });
    }
  }

  /** 바뀐 것이 있을 때만 새로 쌓고, 확정이나 결정을 받을 수 있게 알려요. */
  private keep(requestId: string, prd: Prd): void {
    if (!isDeepStrictEqual(prd, this.requestPrdRepository.latest(requestId)?.prd))
      this.requestPrdRepository.add(requestId, prd);
    const { version } = this.requestPrdRepository.latest(requestId)!;
    this.written.next({ requestId, version, settled: isSettled(prd), asks: waitingIn(prd) });
  }

  private locked(requestId: string): string | undefined {
    const { participants } = this.featureRequestService.find(requestId);
    const team = this.teamService.find();
    if (!heldBy(participants, team).includes(team.me)) return '참여자만 수정할 수 있어요.';
    const writing = this.writings.get(requestId);
    return writing && !writing.problem
      ? 'AI가 대화를 PRD에 반영하고 있어요. 마치면 수정할 수 있어요.'
      : undefined;
  }
}

function checked(value: unknown): Prd {
  const errors = shapeErrors(value, PRD_SPECS, 'prd', '$');
  if (errors.length) throw new Error(`AI가 쓴 PRD의 형식이 맞지 않아요.\n${errors.join('\n')}`);
  const prd = value as Prd;
  for (const [label, items] of [
    ['규칙', prd.rules],
    ['담당 역할에게 물어볼 질문', prd.asks],
  ] as const) {
    const ids = items.map(({ id }) => id);
    const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (twice.length) throw new Error(`${label}의 id가 겹쳐요: ${twice.join(', ')}`);
  }
  return prd;
}

/** 이미 넘긴 물음은 에이전트가 고치거나 빼지 못하게 그대로 두고 새것만 더해요. 넘길 역할이 없는 물음은 대화에서 정해요. */
function handed(prd: Prd, kept: PrdAsk[], policies: Policy[]): Prd {
  const added = prd.asks.filter(({ id }) => !kept.some((ask) => ask.id === id));
  const known = ({ topic }: PrdAsk): boolean => policies.some(({ id }) => id === topic);
  const unknown = added.filter((ask) => !known(ask)).map(({ question }) => question);
  return { ...prd, asks: [...kept, ...added.filter(known)], open: [...prd.open, ...unknown] };
}

function shown({ asks, ...prd }: Prd): PrdResponse {
  const answered = asks.flatMap(({ question, answer }) => (answer ? [{ question, answer }] : []));
  return { ...prd, place: placeOf(prd), answered };
}

/** 새로 만들 제품일 수도 있어서 맵이 아니라 PRD에 적은 이름을 써요. */
function placeOf({ line, product }: Pick<Prd, 'line' | 'product'>): NamedPlace | undefined {
  if (!product) return undefined;
  const label = line ? `${line.label} › ${product.label}` : product.label;
  return { kind: 'product', id: product.id, label };
}

const waitingIn = ({ asks }: Prd): PrdAsk[] => asks.filter(({ answer }) => !answer);

/** 구현하다 막혀서 물은 것은 확정한 뒤의 일이라 넣지 않아요. */
const handedIn = (prd: Prd): string[] =>
  waitingIn(prd)
    .filter(({ fromBuild }) => !fromBuild)
    .map(({ question }) => question);

export const screenRules = ({ rules }: Pick<Prd, 'rules'>): ScreenRule[] =>
  rules.filter(({ check }) => check === 'screen').map(({ id, text }) => ({ id, text }));

const isSettled = (prd: Prd): boolean => !leftIn(prd).length && !handedIn(prd).length;

function leftIn({ line, product, can, hypothesis, rules, events, uncounted, open }: Prd): string[] {
  return [
    ...(line && product ? [] : ['어느 제품에 들어가는지']),
    ...(can ? [] : ['무엇을 할 수 있게 되는지']),
    ...(hypothesis ? [] : ['구현하면 무엇이 달라질지']),
    ...(rules.length ? [] : ['꼭 지켜야 하는 규칙']),
    ...(events.length || uncounted ? [] : ['가설이 맞는지 보려고 측정할 행동']),
    ...open,
  ];
}
