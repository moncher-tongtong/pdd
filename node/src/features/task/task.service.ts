import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Subject } from 'rxjs';
import { isSamePlan, serverPlanSheet } from '../../utils/server-plan.util.js';
import type { ServerPlan } from '../../utils/server-plan.util.js';
import { Place } from '../../place.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import type { BuildAsk, PrdVersion } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdService, screenRules } from '../request-prd/request-prd.service.js';
import type { Member, Team } from '../team/entities/team.entity.js';
import { HOSTING_TOPICS } from '../team/constants/team.constant.js';
import { heldBy, TeamService } from '../team/team.service.js';
import type {
  BuildDecision,
  BuildQuestion,
  BuildTaskKind,
  PrdStage,
  Task,
  TaskKind,
  TaskState,
  Vote,
} from './entities/task.entity.js';
import { TaskRepository } from './interfaces/task-repository.interface.js';
import type { NeedProgress, TaskResponse } from './interfaces/task-response.interface.js';

const now = (): number => Date.now() / 1000;

/** 에이전트가 맡긴 일 가운데 사람이 결정해야 하는 것을 모아 두고, 결정할 수 있는 사람에게만 받아요. */
@Injectable()
export class TaskService {
  /** 참여자가 모두 PRD를 확정하거나 구현하다 막힌 물음에 답해서, 만들 수 있게 된 요청을 알려요. */
  readonly settled = new Subject<string>();

  /** 쉬고 있던 구현을 이어 가기로 한 것을 알려요. */
  readonly resumed = new Subject<BuildDecision>();

  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly teamService: TeamService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly requestPrdService: RequestPrdService,
    private readonly place: Place,
    private readonly featureSwitchService: FeatureSwitchService,
  ) {
    requestPrdService.written.subscribe((version) => this.raise(version));
  }

  list(): TaskResponse[] {
    return this.taskRepository
      .findAll()
      .filter(({ state }) => state !== 'withdrawn')
      .map((task) => this.told(task));
  }

  /**
   * 내용이 바뀌어 거둔 결정이면 그 뒤에 새로 올라와 기다리는 것을 내놓아요. 기다리는 것이 없으면 이미 끝난 PRD 확정을,
   * 구현에 대한 결정이었으면 끝난 구현의 결정까지 봐서 나중 것을 내놓아요.
   */
  find(id: string): TaskResponse {
    const task = this.existing(id);
    if (task.state !== 'withdrawn') return this.told(task);
    const renewed = this.taskRepository
      .of(task.requestId)
      .filter(({ state, createdAt }) => state !== 'withdrawn' && createdAt >= task.createdAt);
    return this.told(
      renewed.find(({ state }) => state === 'waiting') ??
        renewed.findLast(({ kind }) => kind === 'prd' || (isAboutBuild(task.kind) && isAboutBuild(kind))) ??
        task,
    );
  }

  /** 요청 하나에서 사람이 정해야 다음으로 가는 결정이에요. 남의 확정만 기다리는 PRD는 넣지 않아요. */
  waitingIn(requestId: unknown): TaskResponse[] {
    if (typeof requestId !== 'string') throw new BadRequestException('어느 PRD의 결정인지 적어야 해요.');
    this.featureRequestService.find(requestId);
    return this.taskRepository
      .of(requestId)
      .filter(({ state }) => state === 'waiting')
      .map((task) => this.told(task))
      .filter(({ mine, kind }) => mine || kind !== 'prd');
  }

  decide(id: string, form: unknown): TaskResponse {
    const task = this.existing(id);
    const { approve, note } = shaped(form, task);
    if (task.state !== 'waiting') throw new ConflictException('내용이 바뀌었거나 이미 끝난 결정이에요.');
    const team = this.teamService.find();
    const me = team.members.find((member) => member.id === team.me)!;
    const seats = this.seats(task, team);
    const blocked = this.blocked(task, seats, me);
    if (!canDecide(seats, me)) throw new ForbiddenException(blocked);
    if (blocked) throw new ConflictException(blocked);

    const vote: Vote = {
      member: me.id,
      roles: this.teamService.roles(me.id),
      approve,
      note,
      createdAt: now(),
    };
    const votes = [...task.votes.filter(({ member }) => member !== me.id), vote];
    const replaced = [
      ...task.replaced,
      ...task.votes.filter((last) => last.member === me.id && last.note !== note),
    ];
    const done = isFull({ ...task, votes }, seats);
    const state: TaskState = !approve ? 'returned' : done ? 'approved' : 'waiting';
    // 대화를 이어 가지 못하면 끝난 것으로 적지 않게 먼저 말해요.
    if (state !== 'waiting') this.tell(task, vote, team);
    const closed: Task = { ...task, votes, replaced, state };
    this.taskRepository.save(closed);
    const { kind, requestId } = task;
    if (isAboutBuild(kind) && state !== 'waiting') this.resumed.next({ requestId, kind, note });
    const unblocks = state === 'approved' && (kind === 'prd' || task.ask?.fromBuild);
    if (unblocks && this.prdStage(requestId) === 'settled') this.settled.next(requestId);
    return this.told(closed);
  }

  /** 확정한 뒤에 다시 이야기해서 정할 것이 생겼거나 판이 바뀌었으면 PRD를 쓰는 중으로 돌아가요. */
  prdStage(requestId: string): PrdStage {
    const last = this.taskRepository.of(requestId).findLast(({ kind }) => kind === 'prd');
    if (last?.state === 'waiting') return 'deciding';
    if (last?.state !== 'approved') return 'drafting';
    const { version, left, waiting } = this.requestPrdService.standing(requestId);
    return last.prdVersion !== version || left.length || waiting.length ? 'drafting' : 'settled';
  }

  /** PRD와 함께 확정할 것이 바뀌었을 때, 앞의 것을 보고 한 확정을 거두고 새로 올려요. */
  restartPrd(requestId: string): void {
    const task = this.taskRepository
      .of(requestId)
      .find(({ kind, state }) => kind === 'prd' && state === 'waiting');
    if (!task?.votes.length) return;
    this.taskRepository.save({ ...task, state: 'withdrawn' });
    this.add({ kind: 'prd', requestId }, task.prdVersion);
  }

  /** 확정한 PRD를 구현하다 막힌 물음을 올려요. */
  askFromBuild(requestId: string, asked: BuildAsk): void {
    const ask = this.requestPrdService.ask(requestId, asked);
    this.add({ kind: 'ask', requestId, ask }, this.follow(requestId));
  }

  /** 쉬고 있는 구현을 어떻게 이어 갈지 물어요. 이미 묻고 있으면 그 결정을 돌려주고, 물을 것이 바뀌었으면 새로 물어요. */
  askToResume(requestId: string, question: BuildQuestion): Task {
    const asked = this.taskRepository
      .of(requestId)
      .find((task) => isAboutBuild(task.kind) && task.state === 'waiting');
    const same = ({ kind, reason, hosting }: Partial<Task>): string =>
      JSON.stringify([kind, reason, hosting]);
    if (asked && same(asked) === same(question)) return asked;
    if (asked) this.taskRepository.save({ ...asked, state: 'withdrawn' });
    return this.add({ ...question, requestId }, this.requestPrdService.standing(requestId).version!);
  }

  /** 이 요청에서 마지막으로 물은 서버 구성이 이것이고, 맡은 역할이 확정했는지예요. */
  isConfirmed(requestId: string, plan: ServerPlan): boolean {
    const last = this.taskRepository
      .of(requestId)
      .findLast(({ kind, state }) => kind === 'hosting' && state !== 'withdrawn');
    return last?.state === 'approved' && isSamePlan(last.hosting!.plan, plan);
  }

  /** 물음이나 답만 붙은 새 판을 앞서 올린 PRD 확정에 이어서, 확정을 다시 받지 않게 해요. 새 판을 돌려줘요. */
  private follow(requestId: string): number {
    const last = this.taskRepository.of(requestId).findLast(({ kind }) => kind === 'prd')!;
    const prdVersion = this.requestPrdService.standing(requestId).version!;
    this.taskRepository.save({ ...last, prdVersion });
    return prdVersion;
  }

  /**
   * 끝난 결정을 대화하는 에이전트에게 말해요.
   *
   * 받아들인 PRD는 고칠 것이 없고, 구현에 대한 결정과 구현하다 막힌 물음의 답은 만드는 에이전트가 받아서 말하지 않아요.
   */
  private tell({ kind, requestId, ask }: Task, { approve, note }: Vote, team: Team): void {
    if (!ask) {
      if (kind === 'prd' && !approve) this.requestChatService.say(requestId, { text: note });
      return;
    }
    const topic = topicOf({ kind, ask }, team);
    const told = approve
      ? `${topic}의 답이 나왔어요.`
      : `${topic}에 답하지 않고 이 대화에서 정하기로 했어요.`;
    const isDrafting = this.prdStage(requestId) === 'drafting';
    this.requestPrdService.settle(requestId, ask.id, approve ? note : undefined);
    if (ask.fromBuild && approve) {
      if (!isDrafting) this.follow(requestId);
      return;
    }
    this.requestChatService.say(requestId, { text: `${told}\n\n${ask.question}\n→ ${note}` });
  }

  /** 넘긴 물음은 역할에게, 다 정한 PRD는 참여자에게 올려요. 앞의 PRD로 만든 것에 대한 결정은 거둬요. */
  private raise({ requestId, version, settled, asks }: PrdVersion): void {
    const tasks = this.taskRepository.of(requestId);
    const waiting = tasks.filter(({ state }) => state === 'waiting');
    for (const ask of asks) {
      if (!waiting.some((task) => task.ask?.id === ask.id))
        this.add({ kind: 'ask', requestId, ask }, version);
    }
    for (const task of waiting) {
      if (isAboutBuild(task.kind) && task.prdVersion !== version)
        this.taskRepository.save({ ...task, state: 'withdrawn' });
    }
    this.raisePrd(
      tasks.findLast(({ kind, state }) => kind === 'prd' && state !== 'withdrawn'),
      { requestId, version, settled },
    );
  }

  /** 기다리던 PRD의 내용이 바뀌었으면 앞의 결정을 거두고 새로 올려요. */
  private raisePrd(
    last: Task | undefined,
    { requestId, version, settled }: Pick<PrdVersion, 'requestId' | 'version' | 'settled'>,
  ): void {
    const same = last?.prdVersion === version && settled;
    if (same && last.state !== 'returned') return;
    if (last?.state === 'waiting') this.taskRepository.save({ ...last, state: 'withdrawn' });
    if (settled) this.add({ kind: 'prd', requestId }, version);
  }

  private add(
    asked: Pick<Task, 'kind' | 'requestId' | 'ask' | 'reason' | 'hosting'>,
    prdVersion: number,
  ): Task {
    const id = randomUUID().slice(0, 8);
    const task: Task = {
      ...asked,
      id,
      prdVersion,
      createdAt: now(),
      state: 'waiting',
      votes: [],
      replaced: [],
    };
    this.taskRepository.save(task);
    return task;
  }

  private existing(id: string): Task {
    const task = this.taskRepository.findAll().find((item) => item.id === id);
    if (!task) throw new NotFoundException('결정을 찾을 수 없어요.');
    return task;
  }

  private told(task: Task): TaskResponse {
    const { label } = this.featureRequestService.find(task.requestId);
    const team = this.teamService.find();
    const topic = topicOf(task, team);
    const votes = task.votes.map((vote) => ({ ...vote, name: this.teamService.name(vote.member) }));
    const { hosting, replaced: _, ...rest } = task;
    const serverPlan = hosting && serverPlanSheet(hosting);
    if (task.state !== 'waiting') {
      const doing = this.isMoving(task) ? this.doing(task) : undefined;
      const blocked =
        task.state === 'withdrawn'
          ? 'PRD가 바뀌어서 이 결정은 취소됐어요. PRD를 마저 정하면 결정할 일에 다시 추가돼요.'
          : undefined;
      return { ...rest, label, topic, votes, serverPlan, needs: [], mine: false, blocked, doing };
    }
    const me = team.members.find((member) => member.id === team.me)!;
    const seats = this.seats(task, team);
    const needs = seats.map((seat) => ({ label: seat.label, count: seat.count, done: doneIn(task, seat) }));
    const { prd } = this.requestPrdService.find(task.requestId);
    const left = needs.filter(({ count, done }) => done < count);
    return {
      ...rest,
      label,
      topic,
      votes,
      needs,
      waited: (left.length ? left : needs).map((need) => need.label).join(', '),
      progress: progressOf(needs),
      proposed: task.votes.at(-1)?.note ?? task.ask?.suggestion,
      mine: canDecide(seats, me) && !isWaitingOthers(task, seats, me),
      blocked: this.blocked(task, seats, me),
      doing: this.doing(task),
      prd: isAboutBuild(task.kind) ? undefined : prd,
      serverPlan,
      toSee: task.kind === 'merge' && prd ? screenRules(prd) : undefined,
    };
  }

  /**
   * 물음과 서버 구성은 맡은 역할이, PRD는 참여자 모두가 결정해요. 맡은 역할이 없으면 참여자가 해요. 구현을 이어 가는 것은
   * 참여자 가운데 한 명이면 돼요.
   *
   * 참여자가 모두 나갔는데 이어받을 관리자도 없으면 관리자의 자리를 비워 둬요.
   */
  private seats(task: Task, team: Team): Seat[] {
    const { members, roles, policies } = team;
    const topics = task.kind === 'hosting' ? HOSTING_TOPICS : [task.ask?.topic];
    const needs = policies.filter(({ id }) => topics.includes(id)).flatMap((policy) => policy.needs);
    if (needs.length) {
      const counts = new Map<string, number>();
      for (const { role, count } of needs) counts.set(role, Math.max(count, counts.get(role) ?? 0));
      return [...counts].map(([role, count]) => ({
        label: roles.find(({ id }) => id === role)!.label,
        count,
        by: 'role',
        members: members.filter((member) => member.roles.includes(role)).map(({ id }) => id),
      }));
    }
    const holders = heldBy(this.featureRequestService.find(task.requestId).participants, team);
    if (!holders.length) return [{ label: '관리자', count: 1, by: 'anyone', members: [] }];
    if (isAboutBuild(task.kind)) return [{ label: '참여자', count: 1, by: 'anyone', members: holders }];
    return members
      .filter(({ id }) => holders.includes(id))
      .map(({ id, name }) => ({ label: name, count: 1, by: 'person', members: [id] }));
  }

  /** 에이전트가 PRD에 옮길 것이 있는 마지막 결정인지예요. */
  private isMoving(task: Task): boolean {
    if (isAboutBuild(task.kind) || (task.kind === 'prd' && task.state === 'approved')) return false;
    return Math.max(...this.taskRepository.of(task.requestId).map(closedAt)) === closedAt(task);
  }

  private doing({ requestId }: Task): string | undefined {
    const { replyingSince, writingPrdSince } = this.requestChatService.find(requestId);
    return replyingSince || writingPrdSince ? 'AI가 대화를 PRD에 반영하고 있어요.' : undefined;
  }

  /** 아이디어는 컨펌할 때 이미 모여서, 바로 시작한 작업만 봐요. */
  private short(requestId: string, gathered: number): number {
    return this.featureRequestService.find(requestId).direct
      ? this.teamService.find().ideaQuorum - gathered
      : 0;
  }

  private blocked(task: Task, seats: Seat[], me: Member): string | undefined {
    if (!canDecide(seats, me)) {
      const labels = seats.map(({ label }) => label).join(', ');
      return REFUSALS[seats[0].by](labels);
    }
    // 만드는 사이에 PRD가 바뀌면 합치기 전에 멈춰서, 이야기를 옮겨 적는 동안에도 결정할 수 있어요.
    if (isAboutBuild(task.kind)) return this.featureSwitchService.blocked('build', this.place.organization);
    const short = task.ask ? 0 : this.short(task.requestId, seats.length);
    if (short > 0) return `참여자가 ${short}명 더 있어야 확정할 수 있어요.`;
    if (isWaitingOthers(task, seats, me)) return '내 결정은 마쳤어요. 다른 사람을 기다리고 있어요.';
    // 답을 다시 받으면 PRD도 다시 적어서, 둘 다 멈췄으면 답부터 받게 해요.
    if (!task.ask && this.requestChatService.find(task.requestId).state === 'stopped') {
      return 'AI가 마지막 메시지에 답하지 못했어요. 대화에서 답변을 다시 받으면 결정할 수 있어요.';
    }
    if (!task.ask && this.requestPrdService.find(task.requestId).state === 'stopped') {
      return '마지막 대화를 PRD에 반영하지 못했어요. PRD에서 ‘다시 쓰기’를 눌러 반영하면 결정할 수 있어요.';
    }
    const doing = this.doing(task);
    return doing && `${doing} 마치면 결정할 수 있어요.`;
  }
}

/** 이 사람들 가운데 `count`명이 결정해야 해요. */
interface Seat {
  label: string;
  count: number;
  /** 역할을 맡은 사람의 자리인지, 정해진 한 사람의 자리인지, `label`인 사람이면 누구든 되는 자리인지예요. */
  by: 'role' | 'person' | 'anyone';
  members: string[];
}

/** 앉을 자리가 없는 사람에게 누가 결정할 수 있는지 알려요. */
const REFUSALS: Record<Seat['by'], (labels: string) => string> = {
  role: (labels) => `${labels} 역할을 맡은 사람만 결정할 수 있어요.`,
  person: (labels) => `참여자만 결정할 수 있어요: ${labels}`,
  anyone: (labels) => `${labels}만 결정할 수 있어요.`,
};

const isAboutBuild = (kind: TaskKind): kind is BuildTaskKind =>
  kind === 'merge' || kind === 'build' || kind === 'hosting';

function shaped(form: unknown, { kind }: Task): { approve: boolean; note?: string } {
  const { approve, note } = (form ?? {}) as { approve?: unknown; note?: unknown };
  if (typeof approve !== 'boolean') throw new BadRequestException('승인할지 수정을 요청할지 정해야 해요.');
  if (approve && kind !== 'ask') return { approve };
  if (typeof note !== 'string' || !note.trim()) {
    throw new BadRequestException(approve ? '답을 적어 주세요.' : '이유를 적어 주세요.');
  }
  return { approve, note: note.trim() };
}

const TOPICS: Record<Exclude<TaskKind, 'ask'>, string> = {
  prd: 'PRD 확정',
  merge: '확인하고 합치기',
  build: '멈춘 구현',
  hosting: '서버 구성 확정',
};

function topicOf({ kind, ask }: Pick<Task, 'kind' | 'ask'>, { policies }: Team): string {
  if (kind !== 'ask') return TOPICS[kind];
  const policy = policies.find(({ id }) => id === ask?.topic);
  return `${policy?.label ?? (ask?.fromBuild ? '구현 중' : '담당자')} 결정`;
}

type Turn = Pick<Task, 'state' | 'createdAt' | 'votes'>;

const closedAt = ({ votes }: Turn): number => votes.at(-1)?.createdAt ?? 0;

/** 기다리는 것은 먼저 올라온 것부터, 끝난 것은 나중에 끝난 것부터 그 뒤에 이어요. */
export function byTurn(a: Turn, b: Turn): number {
  const [isWaiting, isNextWaiting] = [a, b].map(({ state }) => state === 'waiting');
  if (isWaiting !== isNextWaiting) return isWaiting ? -1 : 1;
  return isWaiting ? a.createdAt - b.createdAt : closedAt(b) - closedAt(a);
}

/** 이 사람의 차례가 된 때예요. 앞서 낸 답과 다른 답이 나왔으면 그때 다시 차례가 돼요. */
export function turnedAt({ createdAt, votes }: Turn, member: string): number {
  const own = votes.find((vote) => vote.member === member);
  if (!own) return createdAt;
  const agreed = votes.findLastIndex(({ note }) => note === own.note);
  return votes[agreed + 1]?.createdAt ?? createdAt;
}

const canDecide = (seats: Seat[], me: Member): boolean =>
  seats.some(({ members }) => members.includes(me.id));

/** 답이 서로 다르면 마지막 답에 모인 사람만 세요. */
const agreed = ({ votes }: Task): string[] =>
  votes.filter(({ note }) => note === votes.at(-1)?.note).map(({ member }) => member);

const doneIn = (task: Task, { members }: Seat): number =>
  agreed(task).filter((member) => members.includes(member)).length;

/** 한 자리에 필요한 것보다 많이 모여도 다른 자리를 채우지 못해요. */
function progressOf(needs: NeedProgress[]): number {
  const total = (counts: number[]): number => counts.reduce((sum, count) => sum + count, 0);
  const gathered = needs.map(({ count, done }) => Math.min(count, done));
  return total(gathered) / total(needs.map(({ count }) => count));
}

const isFull = (task: Task, seats: Seat[]): boolean =>
  seats.every((seat) => doneIn(task, seat) >= seat.count);

/** 역할이 바뀌어서 이미 다 찼으면 한 번 더 눌러 끝낼 수 있게 기다리지 않아요. */
const isWaitingOthers = (task: Task, seats: Seat[], me: Member): boolean =>
  agreed(task).includes(me.id) && !isFull(task, seats);
