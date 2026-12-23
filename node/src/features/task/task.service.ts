import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Subject } from 'rxjs';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import type { BuildAsk, PrdVersion } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { Member, Team } from '../team/entities/team.entity.js';
import { TeamService } from '../team/team.service.js';
import type { PrdStage, Task, TaskState, Vote } from './entities/task.entity.js';
import { TaskRepository } from './interfaces/task-repository.interface.js';
import type { TaskResponse } from './interfaces/task-response.interface.js';

const now = (): number => Date.now() / 1000;

/** 에이전트가 맡긴 일 가운데 사람이 결정해야 하는 것을 모아 두고, 결정할 수 있는 사람에게만 받아요. */
@Injectable()
export class TaskService {
  /** 참여자가 모두 PRD를 확정하거나 구현하다 막힌 물음에 답해서, 만들 수 있게 된 요청을 알려요. */
  readonly settled = new Subject<string>();

  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly teamService: TeamService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly requestPrdService: RequestPrdService,
  ) {
    requestPrdService.written.subscribe((version) => this.raise(version));
  }

  /** 기다리는 것은 먼저 올라온 것부터, 끝난 것은 나중에 끝난 것부터 그 뒤에 이어요. */
  list(): TaskResponse[] {
    const tasks = this.taskRepository.findAll();
    const waiting = tasks.filter(({ state }) => state === 'waiting');
    const closed = tasks
      .filter(({ state }) => state === 'approved' || state === 'returned')
      .toSorted((a, b) => closedAt(b) - closedAt(a));
    return [...waiting, ...closed].map((task) => this.told(task));
  }

  decide(id: string, form: unknown): TaskResponse {
    const task = this.taskRepository.findAll().find((item) => item.id === id);
    if (!task) throw new NotFoundException('없는 결정이에요.');
    const { approve, note } = shaped(form, task);
    if (task.state !== 'waiting') throw new ConflictException('내용이 바뀌었거나 이미 끝난 결정이에요.');
    const team = this.teamService.find();
    const me = team.members.find((member) => member.id === team.me)!;
    const seats = this.seats(task, team);
    const blocked = this.blocked(task, seats, me);
    if (!canDecide(seats, me)) throw new ForbiddenException(blocked);
    if (blocked) throw new ConflictException(blocked);

    const roles = team.roles.filter((role) => me.roles.includes(role.id)).map(({ label }) => label);
    const vote: Vote = { member: me.id, name: me.name, roles, approve, note, createdAt: now() };
    const votes = [...task.votes.filter(({ member }) => member !== me.id), vote];
    const done = isFull({ ...task, votes }, seats);
    const state: TaskState = !approve ? 'returned' : done ? 'approved' : 'waiting';
    // 대화를 이어 가지 못하면 끝난 것으로 적지 않게 먼저 말해요.
    if (state !== 'waiting') this.tell(task, vote, team);
    const closed: Task = { ...task, votes, state };
    this.taskRepository.save(closed);
    const unblocks = state === 'approved' && (!task.ask || task.ask.fromBuild);
    if (unblocks && this.prdStage(task.requestId) === 'settled') this.settled.next(task.requestId);
    return this.told(closed);
  }

  /** 확정한 뒤에 다시 이야기해서 정할 것이 생겼으면 PRD를 쓰는 중으로 돌아가요. */
  prdStage(requestId: string): PrdStage {
    const last = this.taskRepository
      .findAll()
      .findLast((task) => task.requestId === requestId && task.kind === 'prd');
    if (last?.state === 'waiting') return 'deciding';
    return last?.state === 'approved' && !this.requestPrdService.find(requestId).left.length
      ? 'settled'
      : 'drafting';
  }

  /** PRD와 함께 확정할 것이 바뀌었을 때, 앞의 것을 보고 한 확정을 거두고 새로 올려요. */
  restartPrd(requestId: string): void {
    const task = this.taskRepository
      .findAll()
      .find((item) => item.requestId === requestId && item.kind === 'prd' && item.state === 'waiting');
    if (!task?.votes.length) return;
    this.taskRepository.save({ ...task, state: 'withdrawn' });
    this.add({ kind: 'prd', requestId }, task.prdVersion);
  }

  /** 확정한 PRD를 구현하다 막힌 물음을 올려요. */
  askFromBuild(requestId: string, asked: BuildAsk): void {
    const ask = this.requestPrdService.ask(requestId, asked);
    this.add({ kind: 'ask', requestId, ask }, this.follow(requestId));
  }

  /** 물음이나 답만 붙은 새 판을 앞서 올린 PRD 확정에 이어서, 확정을 다시 받지 않게 해요. 새 판을 돌려줘요. */
  private follow(requestId: string): number {
    const last = this.taskRepository
      .findAll()
      .findLast((task) => task.requestId === requestId && task.kind === 'prd')!;
    const prdVersion = this.requestPrdService.find(requestId).version!;
    this.taskRepository.save({ ...last, prdVersion });
    return prdVersion;
  }

  /**
   * 끝난 결정을 대화하는 에이전트에게 말해요.
   *
   * 받아들인 PRD는 고칠 것이 없고, 구현하다 막힌 물음의 답은 만드는 에이전트가 PRD에서 읽어서 말하지 않아요.
   */
  private tell({ requestId, ask }: Task, { approve, note }: Vote, team: Team): void {
    if (!ask) {
      if (!approve) this.requestChatService.say(requestId, { text: note });
      return;
    }
    const topic = topicOf({ ask }, team);
    const told = approve ? `${topic}이 끝났어요.` : `${topic}으로 넘기지 않고 여기서 정해요.`;
    this.requestPrdService.settle(requestId, ask.id, approve ? note : undefined);
    if (ask.fromBuild && approve) {
      this.follow(requestId);
      return;
    }
    this.requestChatService.say(requestId, { text: `${told}\n\n${ask.question}\n→ ${note}` });
  }

  /** 넘긴 물음은 역할에게, 다 정한 PRD는 참여자에게 올려요. */
  private raise({ requestId, version, settled, asks }: PrdVersion): void {
    const tasks = this.taskRepository.findAll().filter((item) => item.requestId === requestId);
    const waiting = tasks.filter(({ state }) => state === 'waiting');
    for (const ask of asks) {
      if (!waiting.some((task) => task.ask?.id === ask.id))
        this.add({ kind: 'ask', requestId, ask }, version);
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

  private add(task: Pick<Task, 'kind' | 'requestId' | 'ask'>, prdVersion: number): void {
    const id = randomUUID().slice(0, 8);
    this.taskRepository.save({ ...task, id, prdVersion, createdAt: now(), state: 'waiting', votes: [] });
  }

  private told(task: Task): TaskResponse {
    const { label } = this.featureRequestService.find(task.requestId);
    const team = this.teamService.find();
    const topic = topicOf(task, team);
    if (task.state !== 'waiting') {
      const doing = this.isMoving(task) ? this.doing(task) : undefined;
      return { ...task, label, topic, needs: [], mine: false, doing };
    }
    const me = team.members.find((member) => member.id === team.me)!;
    const seats = this.seats(task, team);
    return {
      ...task,
      label,
      topic,
      needs: seats.map((seat) => ({ label: seat.label, count: seat.count, done: doneIn(task, seat) })),
      mine: canDecide(seats, me) && !isWaitingOthers(task, seats, me),
      blocked: this.blocked(task, seats, me),
      doing: this.doing(task),
      prd: this.requestPrdService.find(task.requestId).prd,
    };
  }

  /** 물음은 맡은 역할이, PRD는 참여자 모두가 결정해요. 맡은 역할이 없는 물음도 참여자가 해요. */
  private seats(task: Task, { members, roles, policies }: Team): Seat[] {
    const policy = policies.find(({ id }) => id === task.ask?.topic);
    if (policy) {
      return policy.needs.map(({ role, count }) => ({
        label: roles.find(({ id }) => id === role)!.label,
        count,
        role: true,
        members: members.filter((member) => member.roles.includes(role)).map(({ id }) => id),
      }));
    }
    const { participants } = this.featureRequestService.find(task.requestId);
    return members
      .filter(({ id }) => participants.includes(id))
      .map(({ id, name }) => ({ label: name, count: 1, role: false, members: [id] }));
  }

  /** 에이전트가 PRD에 옮길 것이 있는 마지막 결정인지예요. */
  private isMoving(task: Task): boolean {
    if (task.kind === 'prd' && task.state === 'approved') return false;
    const same = this.taskRepository.findAll().filter(({ requestId }) => requestId === task.requestId);
    return Math.max(...same.map(closedAt)) === closedAt(task);
  }

  private doing({ requestId }: Task): string | undefined {
    const { replyingSince, writingPrdSince } = this.requestChatService.find(requestId);
    return replyingSince || writingPrdSince ? 'AI가 이야기를 PRD에 반영하고 있어요.' : undefined;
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
      return seats.some(({ role }) => role)
        ? `${labels} 역할을 맡은 사람만 결정할 수 있어요.`
        : `참여자만 결정할 수 있어요: ${labels}`;
    }
    const short = task.ask ? 0 : this.short(task.requestId, seats.length);
    if (short > 0) return `참여자가 ${short}명 더 있어야 확정할 수 있어요.`;
    if (isWaitingOthers(task, seats, me)) return '내 결정은 마쳤어요. 다른 사람을 기다리고 있어요.';
    if (!task.ask && this.requestPrdService.find(task.requestId).state === 'stopped') {
      return '마지막 이야기를 PRD에 옮겨 적지 못했어요. PRD에서 다시 정리하면 결정할 수 있어요.';
    }
    const doing = this.doing(task);
    return doing && `${doing} 마치면 결정할 수 있어요.`;
  }
}

/** 이 사람들 가운데 `count`명이 결정해야 해요. */
interface Seat {
  label: string;
  count: number;
  /** 역할로 맡은 자리인지예요. 아니면 참여자 한 사람의 자리예요. */
  role: boolean;
  members: string[];
}

function shaped(form: unknown, { kind }: Task): { approve: boolean; note?: string } {
  const { approve, note } = (form ?? {}) as { approve?: unknown; note?: unknown };
  if (typeof approve !== 'boolean') throw new BadRequestException('받아들일지 돌려보낼지 정해야 해요.');
  if (approve && kind === 'prd') return { approve };
  if (typeof note !== 'string' || !note.trim()) {
    throw new BadRequestException(
      approve ? '무엇으로 정했는지 적어야 해요.' : '돌려보내는 까닭을 적어야 해요.',
    );
  }
  return { approve, note: note.trim() };
}

function topicOf({ ask }: Pick<Task, 'ask'>, { policies }: Team): string {
  if (!ask) return 'PRD 확정';
  const policy = policies.find(({ id }) => id === ask.topic);
  return `${policy?.label ?? (ask.fromBuild ? '구현 중' : '넘긴')} 결정`;
}

const closedAt = ({ votes }: Task): number => votes.at(-1)?.createdAt ?? 0;

const canDecide = (seats: Seat[], me: Member): boolean =>
  seats.some(({ members }) => members.includes(me.id));

/** 답이 서로 다르면 마지막 답에 모인 사람만 세요. */
const agreed = ({ votes }: Task): string[] =>
  votes.filter(({ note }) => note === votes.at(-1)?.note).map(({ member }) => member);

const doneIn = (task: Task, { members }: Seat): number =>
  agreed(task).filter((member) => members.includes(member)).length;

const isFull = (task: Task, seats: Seat[]): boolean =>
  seats.every((seat) => doneIn(task, seat) >= seat.count);

/** 역할이 바뀌어서 이미 다 찼으면 한 번 더 눌러 끝낼 수 있게 기다리지 않아요. */
const isWaitingOthers = (task: Task, seats: Seat[], me: Member): boolean =>
  agreed(task).includes(me.id) && !isFull(task, seats);
