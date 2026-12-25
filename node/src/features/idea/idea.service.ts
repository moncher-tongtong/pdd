import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import { jsonSchema, shapeErrors, tidied } from '../../utils/shape.util.js';
import { WatchedMap } from '../../utils/watched-map.util.js';
import { acting } from '../account/account.service.js';
import { AgentService } from '../agent/agent.service.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService, toldPlace } from '../product-definition/product-definition.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { TaskService } from '../task/task.service.js';
import type { TeamResponse } from '../team/interfaces/team-response.interface.js';
import { heldBy, nameOf, notAuthor, TeamService } from '../team/team.service.js';
import { IDEA_SPECS, IDEA_STAGES, STAGE_LABELS } from './constants/idea.constant.js';
import type { Idea, IdeaProposal, IdeaSummary, Opinion } from './entities/idea.entity.js';
import { IdeaRepository } from './interfaces/idea-repository.interface.js';
import type { IdeaActionResponse, IdeaGroup, IdeaResponse } from './interfaces/idea-response.interface.js';

const SCHEMA = jsonSchema(IDEA_SPECS, 'summary');
const now = (): number => Date.now() / 1000;

/** 의견을 모아 다듬고, 올린 사람이 컨펌하면 PRD를 쓰기 시작해요. 컨펌하기 전에는 아무에게도 결정을 맡기지 않아요. */
@Injectable()
export class IdeaService implements OnModuleDestroy {
  /** 정리를 시작하거나 마치면 알려요. */
  readonly changes = new Subject<void>();

  /** 아이디어마다 마지막으로 시작한 정리예요. 마치면 지우고, 마치지 못하면 까닭을 남겨요. */
  private readonly writings = new WatchedMap<string, { startedAt: number; problem?: string }>(() =>
    this.changes.next(),
  );
  private readonly closed = new AbortController();

  constructor(
    private readonly ideaRepository: IdeaRepository,
    private readonly agentService: AgentService,
    private readonly teamService: TeamService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly taskService: TaskService,
  ) {}

  /** 나중에 올린 것부터 돌려줘요. */
  list(): IdeaResponse[] {
    const team = this.teamService.find();
    return this.ideaRepository
      .findAll()
      .toReversed()
      .map((idea) => this.told(idea, team));
  }

  /** 단계의 차례대로 묶고, 비어 있는 묶음은 빼요. 묶음 안에서는 나중에 올린 것부터예요. */
  groups(): IdeaGroup[] {
    const ideas = this.list();
    return IDEA_STAGES.map((stage) => ({
      label: STAGE_LABELS[stage],
      ideas: ideas.filter((idea) => idea.stage === stage),
    })).filter((group) => group.ideas.length);
  }

  /** 올린 사람은 참여자가 돼요. */
  propose(form: unknown): IdeaResponse {
    const proposal = shaped<IdeaProposal>(form, 'proposal');
    const place = proposal.place && this.productDefinitionService.named(proposal.place);
    const { me } = this.teamService.find();
    const id = randomUUID().slice(0, 8);
    this.ideaRepository.add({ ...proposal, place, id, author: me, createdAt: now() });
    this.ideaRepository.join(id, me);
    return this.summarize(id);
  }

  /** 정리도 처음부터 다시 해요. 더한 의견과 참여자, 맵에서 고른 자리는 그대로예요. */
  edit(id: string, form: unknown): IdeaResponse {
    this.own(this.unconfirmed(id), '수정할');
    this.ideaRepository.edit(id, shaped(form, 'edit'));
    return this.summarize(id);
  }

  remove(id: string): void {
    this.own(this.unconfirmed(id), '지울');
    this.ideaRepository.remove(id);
    this.writings.delete(id);
  }

  addOpinion(id: string, form: unknown): IdeaResponse {
    this.unconfirmed(id);
    const { text } = shaped<Pick<Opinion, 'text'>>(form, 'opinion');
    this.ideaRepository.addOpinion(id, { author: this.teamService.find().me, text, createdAt: now() });
    return this.one(id);
  }

  /** PRD로 넘길 의견은 올린 사람이 골라요. 뺀 것도 지우지 않아서 다시 넣을 수 있어요. */
  dropOpinion(id: string, opinion: number, dropped: boolean): IdeaResponse {
    const idea = this.unconfirmed(id);
    this.own(idea, '의견을 제외할');
    if (!idea.opinions.some((item) => item.id === opinion))
      throw new NotFoundException('의견을 찾을 수 없어요.');
    this.ideaRepository.dropOpinion(opinion, dropped);
    return this.one(id);
  }

  join(id: string): IdeaResponse {
    this.unconfirmed(id);
    this.ideaRepository.join(id, this.teamService.find().me);
    return this.one(id);
  }

  leave(id: string): IdeaResponse {
    const { me } = this.teamService.find();
    if (this.unconfirmed(id).author === me)
      throw new ConflictException('올린 사람은 참여를 그만둘 수 없어요.');
    this.ideaRepository.leave(id, me);
    return this.one(id);
  }

  /** 아이디어를 정리하기 시작해요. 앞서 정리하던 것이 있으면 버려요. */
  summarize(id: string): IdeaResponse {
    const idea = this.unconfirmed(id);
    const { me } = this.teamService.find();
    acting.exit(() => void this.write(idea, me));
    return this.one(id);
  }

  /** PRD를 쓸 요청을 열고 에이전트가 먼저 묻게 해요. */
  confirm(id: string): IdeaResponse {
    const idea = this.unconfirmed(id);
    const team = this.teamService.find();
    this.own(idea, '컨펌할');
    const blocked = this.blocked(idea, team);
    if (blocked) throw new ConflictException(blocked);
    const { label, figma, author, participants } = idea;
    const brief = this.brief(idea);
    this.featureRequestService.open({ id, label, figma, idea: brief, author, participants, direct: false });
    this.ideaRepository.confirm(id, {
      member: team.me,
      roles: this.teamService.roles(team.me),
      createdAt: now(),
    });
    this.requestChatService.ask(id);
    return this.one(id);
  }

  onModuleDestroy(): void {
    this.closed.abort();
  }

  private async write({ id, label, body, figma, place }: Idea, person: string): Promise<void> {
    const writing = { startedAt: now() };
    this.writings.set(id, writing);
    try {
      const { worker } = this.agentService.chosen('idea', person);
      const summary = await worker.write({ label, body, figma, place }, SCHEMA, this.closed.signal);
      if (this.writings.get(id) !== writing) return;
      const errors = shapeErrors(summary, IDEA_SPECS, 'summary', '$');
      if (errors.length) throw new Error(`AI가 쓴 요약의 형식이 맞지 않아요.\n${errors.join('\n')}`);
      this.ideaRepository.addSummary(id, summary as IdeaSummary);
      this.writings.delete(id);
    } catch (error) {
      if (this.writings.get(id) === writing)
        this.writings.set(id, { ...writing, problem: (error as Error).message });
    }
  }

  /** PRD를 쓰는 에이전트는 아이디어를 보지 않아서 처음 적은 말과 정리, 올린 사람이 남긴 의견을 옮겨 줘요. */
  private brief({ id, body, place, opinions }: Idea): string {
    const { problem, proposal, effect } = this.ideaRepository.latestSummary(id)!;
    const kept = opinions.filter(({ dropped }) => !dropped);
    const lines = (title: string, items: string[]): string[] =>
      items.length ? [`${title}\n${items.map((item) => `- ${item}`).join('\n')}`] : [];
    return [
      ...(place ? [toldPlace(place)] : []),
      body,
      ...lines('컨펌한 요약', [
        ...(problem ? [`문제: ${problem}`] : []),
        `제안: ${proposal}`,
        ...(effect ? [`기대 효과: ${effect}`] : []),
      ]),
      ...lines(
        '의견',
        kept.map(({ text }) => text),
      ),
    ].join('\n\n');
  }

  private one(id: string): IdeaResponse {
    return this.told(this.find(id), this.teamService.find());
  }

  private find(id: string): Idea {
    const idea = this.ideaRepository.findAll().find((item) => item.id === id);
    if (!idea) throw new NotFoundException('아이디어를 찾을 수 없어요.');
    return idea;
  }

  private unconfirmed(id: string): Idea {
    const idea = this.find(id);
    if (idea.confirmation) throw new ConflictException('이미 컨펌한 아이디어예요. PRD에서 계속해 주세요.');
    return idea;
  }

  private own({ author }: Idea, what: string): void {
    const blocked = notAuthor(author, this.teamService.find(), what);
    if (blocked) throw new ForbiddenException(blocked);
  }

  private told(idea: Idea, team: TeamResponse): IdeaResponse {
    const { confirmation, author, opinions, participants, ...rest } = idea;
    const state = this.summaryState(idea);
    const writing = this.writings.get(idea.id);
    const unwritten = state === 'stale' ? '아이디어를 요약하지 못했어요.' : undefined;
    const stage = confirmation ? this.taskService.prdStage(idea.id) : 'gathering';
    return {
      ...rest,
      author: nameOf(author, team),
      mine: heldBy([author], team).includes(team.me),
      stage,
      stageLabel: STAGE_LABELS[stage],
      opinions: opinions.map((opinion) => ({ ...opinion, author: nameOf(opinion.author, team) })),
      participants: participants.map((member) => nameOf(member, team)),
      joined: participants.includes(team.me),
      summarizingSince: state === 'writing' ? writing!.startedAt : undefined,
      summary: this.ideaRepository.latestSummary(idea.id),
      problem: confirmation ? undefined : (writing?.problem ?? unwritten),
      blocked: confirmation ? undefined : this.blocked(idea, team),
      confirmedBy: confirmation && nameOf(confirmation.member, team),
      actions: confirmation ? [] : this.actions(idea, team),
    };
  }

  private actions(idea: Idea, team: TeamResponse): IdeaActionResponse[] {
    const { author, participants } = idea;
    return [
      { kind: 'confirm', blocked: this.blocked(idea, team) },
      { kind: 'opine' },
      { kind: 'choose', blocked: notAuthor(author, team, '의견을 제외할') },
      { kind: 'summarize' },
      ...(author === team.me ? [] : [{ kind: participants.includes(team.me) ? 'leave' : 'join' } as const]),
      { kind: 'edit', blocked: notAuthor(author, team, '수정할') },
      { kind: 'remove', blocked: notAuthor(author, team, '지울') },
    ];
  }

  private summaryState({ id }: Idea): 'writing' | 'stale' | 'ready' {
    const writing = this.writings.get(id);
    if (writing && !writing.problem) return 'writing';
    return this.ideaRepository.latestSummary(id) ? 'ready' : 'stale';
  }

  private blocked(idea: Idea, team: TeamResponse): string | undefined {
    const only = notAuthor(idea.author, team, '컨펌할');
    if (only) return only;
    const short = team.ideaQuorum - heldBy(idea.participants, team).length;
    if (short > 0) return `참여자가 ${short}명 더 있어야 컨펌할 수 있어요.`;
    const state = this.summaryState(idea);
    if (state === 'writing') return 'AI가 아이디어를 요약하고 있어요. 요약이 끝나면 컨펌할 수 있어요.';
    return state === 'stale' ? 'AI 요약이 있어야 컨펌할 수 있어요. 다시 요약해 주세요.' : undefined;
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  const filled = tidied(form);
  const errors = shapeErrors(filled, IDEA_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}
