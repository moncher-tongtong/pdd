import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import type { PrdVersion } from '../request-prd/entities/request-prd.entity.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { Member, Team } from '../team/entities/team.entity.js';
import { TeamService } from '../team/team.service.js';
import type { Task, TaskState, Vote } from './entities/task.entity.js';
import { TaskRepository } from './interfaces/task-repository.interface.js';
import type { TaskResponse, NeedProgress } from './interfaces/task-response.interface.js';

const now = (): number => Date.now() / 1000;

/** 에이전트가 맡긴 일 가운데 사람이 결정해야 하는 것을 모아 두고, 결정할 수 있는 사람에게만 받아요. */
@Injectable()
export class TaskService {
  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly teamService: TeamService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly requestPrdService: RequestPrdService,
  ) {
    requestPrdService.written.subscribe((version) => this.raise(version));
    teamService.changes.subscribe(() => this.recount());
  }

  /** 기다리는 것은 먼저 올라온 것부터, 끝난 것은 나중에 끝난 것부터 그 뒤에 이어요. */
  list(): TaskResponse[] {
    const tasks = this.taskRepository.findAll();
    const waiting = tasks.filter(({ state }) => state === 'waiting');
    const closed = tasks.filter(({ state }) => state === 'approved' || state === 'returned').toReversed();
    return [...waiting, ...closed].map((task) => this.told(task));
  }

  decide(id: string, form: unknown): TaskResponse {
    const { approve, note } = shaped(form);
    const task = this.taskRepository.findAll().find((item) => item.id === id);
    if (!task) throw new NotFoundException('없는 결정이에요.');
    if (task.state !== 'waiting') throw new ConflictException('내용이 바뀌었거나 이미 끝난 결정이에요.');
    const team = this.teamService.find();
    const me = team.members.find((member) => member.id === team.me)!;
    if (!canDecide(task, me, team)) throw new ForbiddenException(this.blocked(task, me, team));
    const blocked = this.blocked(task, me, team);
    if (blocked) throw new ConflictException(blocked);

    const roles = team.roles.filter((role) => me.roles.includes(role.id)).map(({ label }) => label);
    const vote: Vote = { member: me.id, name: me.name, roles, approve, note, createdAt: now() };
    const voted = { ...task, votes: [...task.votes, vote] };
    // 대화를 이어 가지 못하면 돌려보낸 것으로 적지 않게 먼저 말해요.
    if (!approve) this.requestChatService.say(task.requestId, { text: note });
    const closed: Task = { ...voted, state: approve ? counted(voted, team) : 'returned' };
    this.taskRepository.save(closed);
    return this.told(closed);
  }

  /** PRD를 다 정했으면 확정을 받아요. 기다리던 것의 내용이 바뀌었으면 앞의 결정을 거두고 새로 올려요. */
  private raise({ requestId, version, settled }: PrdVersion): void {
    const last = this.taskRepository
      .findAll()
      .findLast((item) => item.requestId === requestId && item.state !== 'withdrawn');
    const same = last?.prdVersion === version && settled;
    if (same && last.state !== 'returned') return;
    if (last?.state === 'waiting') this.taskRepository.save({ ...last, state: 'withdrawn' });
    if (!settled) return;
    this.taskRepository.save({
      id: randomUUID().slice(0, 8),
      kind: 'prd',
      requestId,
      prdVersion: version,
      createdAt: now(),
      state: 'waiting',
      votes: [],
    });
  }

  /** 역할이나 결정 표가 바뀌면 기다리던 결정이 끝날 수 있어요. */
  private recount(): void {
    const team = this.teamService.find();
    for (const task of this.taskRepository.findAll()) {
      if (task.state !== 'waiting') continue;
      const state = counted(task, team);
      if (state !== 'waiting') this.taskRepository.save({ ...task, state });
    }
  }

  private told(task: Task): TaskResponse {
    const { label } = this.featureRequestService.find(task.requestId);
    if (task.state !== 'waiting') {
      const doing = task.state === 'returned' && this.isLast(task) ? this.doing(task) : undefined;
      return { ...task, label, needs: [], mine: false, doing };
    }
    const team = this.teamService.find();
    const me = team.members.find((member) => member.id === team.me)!;
    return {
      ...task,
      label,
      needs: progress(task, team),
      mine: canDecide(task, me, team) && !hasVoted(task, me),
      blocked: this.blocked(task, me, team),
      prd: this.requestPrdService.find(task.requestId).prd,
    };
  }

  private isLast({ id, requestId }: Task): boolean {
    return this.taskRepository.findAll().findLast((item) => item.requestId === requestId)?.id === id;
  }

  private doing({ requestId }: Votable): string | undefined {
    const { state, writingPrd } = this.requestChatService.find(requestId);
    return state === 'replying' || writingPrd ? 'AI가 이야기를 PRD에 반영하고 있어요.' : undefined;
  }

  private blocked(task: Votable, me: Member, team: Team): string | undefined {
    if (!canDecide(task, me, team)) {
      const labels = progress(task, team).map(({ label }) => label);
      return `${labels.join(', ')} 역할을 맡은 사람만 결정할 수 있어요.`;
    }
    if (hasVoted(task, me)) return '내 결정은 마쳤어요. 다른 사람을 기다리고 있어요.';
    if (this.requestPrdService.find(task.requestId).state === 'stopped') {
      return '마지막 이야기를 PRD에 옮겨 적지 못했어요. PRD에서 다시 정리하면 결정할 수 있어요.';
    }
    const doing = this.doing(task);
    return doing && `${doing} 마치면 결정할 수 있어요.`;
  }
}

type Votable = Pick<Task, 'kind' | 'requestId' | 'votes'>;

function shaped(form: unknown): { approve: boolean; note?: string } {
  const { approve, note } = (form ?? {}) as { approve?: unknown; note?: unknown };
  if (typeof approve !== 'boolean') throw new BadRequestException('받아들일지 돌려보낼지 정해야 해요.');
  if (approve) return { approve };
  if (typeof note !== 'string' || !note.trim()) throw new BadRequestException('고칠 것을 적어야 해요.');
  return { approve, note: note.trim() };
}

const needsOf = ({ kind }: Votable, { policies }: Team) =>
  policies.find((policy) => policy.kind === kind)!.needs;

const canDecide = (task: Votable, me: Member, team: Team): boolean =>
  needsOf(task, team).some(({ role }) => me.roles.includes(role));

const hasVoted = ({ votes }: Votable, me: Member): boolean => votes.some(({ member }) => member === me.id);

/** 결정한 뒤에 역할을 내려놓았으면 그 역할로 세지 않아요. */
function progress(task: Votable, team: Team): NeedProgress[] {
  return needsOf(task, team).map(({ role, count }) => ({
    label: team.roles.find(({ id }) => id === role)!.label,
    count,
    done: team.members.filter((member) => member.roles.includes(role) && hasVoted(task, member)).length,
  }));
}

function counted(task: Votable, team: Team): TaskState {
  return progress(task, team).every(({ count, done }) => done >= count) ? 'approved' : 'waiting';
}
