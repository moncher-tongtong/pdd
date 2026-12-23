import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { jsonSchema, shapeErrors } from '../../utils/shape.util.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { ProductDefinition } from '../product-definition/entities/product-definition.entity.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestBuildService } from '../request-build/request-build.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { TaskService } from '../task/task.service.js';
import type { TeamResponse } from '../team/interfaces/team-response.interface.js';
import { TeamService } from '../team/team.service.js';
import { IDEA_SPECS } from './constants/idea.constant.js';
import type { Idea, IdeaProposal, IdeaSummary, NamedPlace, Opinion, Place } from './entities/idea.entity.js';
import { IdeaRepository } from './interfaces/idea-repository.interface.js';
import type { IdeaResponse } from './interfaces/idea-response.interface.js';
import { IdeaWriter } from './interfaces/idea-writer.interface.js';

const SCHEMA = jsonSchema(IDEA_SPECS, 'summary');
const PLACES: Record<Place['kind'], string> = { line: '제품군', product: '제품', feature: '기능' };
const now = (): number => Date.now() / 1000;

/** 의견을 모아 다듬고, 올린 사람이 컨펌하면 PRD를 쓰기 시작해요. 컨펌하기 전에는 아무에게도 결정을 맡기지 않아요. */
@Injectable()
export class IdeaService {
  /** 아이디어마다 마지막으로 시작한 정리예요. 마치면 지우고, 마치지 못하면 까닭을 남겨요. */
  private readonly writings = new Map<string, { startedAt: number; problem?: string }>();

  constructor(
    private readonly ideaRepository: IdeaRepository,
    private readonly ideaWriter: IdeaWriter,
    private readonly teamService: TeamService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestBuildService: RequestBuildService,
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

  /** 올린 사람은 참여자가 돼요. */
  propose(form: unknown): IdeaResponse {
    const proposal = proposed<IdeaProposal>(form, 'proposal');
    const place = proposal.place && this.named(proposal.place);
    const { me } = this.teamService.find();
    const id = randomUUID().slice(0, 8);
    this.ideaRepository.add({ ...proposal, place, id, author: me, createdAt: now() });
    this.ideaRepository.join(id, me);
    return this.summarize(id);
  }

  /** 정리도 처음부터 다시 해요. 더한 의견과 참여자, 맵에서 고른 자리는 그대로예요. */
  edit(id: string, form: unknown): IdeaResponse {
    this.own(this.unconfirmed(id), '고칠');
    this.ideaRepository.edit(id, proposed(form, 'edit'));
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
    this.own(idea, '의견을 뺄');
    if (!idea.opinions.some((item) => item.id === opinion)) throw new NotFoundException('없는 의견이에요.');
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
    void this.write(this.unconfirmed(id));
    return this.one(id);
  }

  /** PRD를 쓸 요청을 열고 에이전트가 먼저 묻게 해요. */
  confirm(id: string): IdeaResponse {
    const idea = this.unconfirmed(id);
    const team = this.teamService.find();
    if (idea.author !== team.me) throw new ForbiddenException(this.blocked(idea, team));
    const blocked = this.blocked(idea, team);
    if (blocked) throw new ConflictException(blocked);
    const { label, figma } = idea;
    this.featureRequestService.open({ id, label, figma, idea: this.brief(idea, team) });
    this.ideaRepository.confirm(id, { member: team.me, createdAt: now() });
    this.requestChatService.ask(id);
    return this.one(id);
  }

  /** PRD와 나눈 대화, 만들던 것을 지우고 아이디어로 돌아가요. 다듬어서 다시 컨펌할 수 있어요. */
  async unconfirm(id: string): Promise<IdeaResponse> {
    const idea = this.find(id);
    if (!idea.confirmation) throw new ConflictException('아직 컨펌하지 않아서 지울 PRD가 없어요.');
    this.own(idea, 'PRD를 지울');
    await this.requestBuildService.discard(id);
    this.requestChatService.forget(id);
    this.featureRequestService.remove(id);
    this.ideaRepository.unconfirm(id);
    return this.one(id);
  }

  private async write({ id, label, body, figma, place }: Idea): Promise<void> {
    const writing: { startedAt: number; problem?: string } = { startedAt: now() };
    this.writings.set(id, writing);
    try {
      const summary = await this.ideaWriter.write({ label, body, figma, place }, SCHEMA);
      if (this.writings.get(id) !== writing) return;
      const errors = shapeErrors(summary, IDEA_SPECS, 'summary', '$');
      if (errors.length) throw new Error(`정리한 모양이 맞지 않아요.\n${errors.join('\n')}`);
      this.ideaRepository.addSummary(id, summary as IdeaSummary);
      this.writings.delete(id);
    } catch (error) {
      writing.problem = (error as Error).message;
    }
  }

  /** PRD를 쓰는 에이전트는 아이디어를 보지 않아서 처음 적은 말과 정리, 올린 사람이 남긴 의견을 옮겨 줘요. */
  private brief({ id, body, place, opinions }: Idea, team: TeamResponse): string {
    const { problem, proposal, effect } = this.ideaRepository.latestSummary(id)!;
    const kept = opinions.filter(({ dropped }) => !dropped);
    const lines = (title: string, items: string[]): string[] =>
      items.length ? [`${title}\n${items.map((item) => `- ${item}`).join('\n')}`] : [];
    return [
      ...(place ? [`맵에서 고른 ${PLACES[place.kind]}: ${place.label}`] : []),
      body,
      ...lines('컨펌한 정리', [
        ...(problem ? [`문제: ${problem}`] : []),
        `제안: ${proposal}`,
        ...(effect ? [`기대: ${effect}`] : []),
      ]),
      ...lines(
        '의견',
        kept.map(({ author, text }) => `${nameOf(author, team)}: ${text}`),
      ),
    ].join('\n\n');
  }

  private named({ kind, id }: Place): NamedPlace {
    const {
      lines = [],
      products = [],
      features = [],
    } = (this.productDefinitionService.find()?.value ?? {}) as Partial<ProductDefinition>;
    const feature = features.find((item) => kind === 'feature' && item.id === id);
    const product = products.find((item) => item.id === (kind === 'product' ? id : feature?.product));
    const line = lines.find((item) => item.id === (kind === 'line' ? id : product?.line));
    const path = [line, product, feature].filter((item) => item !== undefined);
    if (path.at(-1)?.id !== id) throw new BadRequestException('맵에서 사라진 자리예요. 다시 골라요.');
    return { kind, id, label: path.map(({ label }) => label).join(' › ') };
  }

  private one(id: string): IdeaResponse {
    return this.told(this.find(id), this.teamService.find());
  }

  private find(id: string): Idea {
    const idea = this.ideaRepository.findAll().find((item) => item.id === id);
    if (!idea) throw new NotFoundException('없는 아이디어예요.');
    return idea;
  }

  private unconfirmed(id: string): Idea {
    const idea = this.find(id);
    if (idea.confirmation) throw new ConflictException('이미 컨펌해서 PRD에서 이어 가고 있어요.');
    return idea;
  }

  private own({ author }: Idea, what: string): void {
    const team = this.teamService.find();
    if (author !== team.me) throw new ForbiddenException(onlyAuthor(author, team, what));
  }

  private told(idea: Idea, team: TeamResponse): IdeaResponse {
    const { confirmation, author, opinions, participants, ...rest } = idea;
    const summaryState = this.summaryState(idea);
    return {
      ...rest,
      author: nameOf(author, team),
      mine: author === team.me,
      stage: confirmation ? this.taskService.prdStage(idea.id) : 'gathering',
      opinions: opinions.map((opinion) => ({ ...opinion, author: nameOf(opinion.author, team) })),
      participants: participants.map((member) => nameOf(member, team)),
      joined: participants.includes(team.me),
      summaryState,
      summarizingSince: summaryState === 'writing' ? this.writings.get(idea.id)!.startedAt : undefined,
      summary: this.ideaRepository.latestSummary(idea.id),
      problem: this.writings.get(idea.id)?.problem,
      blocked: confirmation ? undefined : this.blocked(idea, team),
      confirmedBy: confirmation && nameOf(confirmation.member, team),
      kept: confirmation && this.kept(idea, team),
    };
  }

  private kept({ id, author }: Idea, team: TeamResponse): string | undefined {
    return author === team.me ? this.requestBuildService.kept(id) : onlyAuthor(author, team, 'PRD를 지울');
  }

  private summaryState({ id }: Idea): IdeaResponse['summaryState'] {
    const writing = this.writings.get(id);
    if (writing && !writing.problem) return 'writing';
    return this.ideaRepository.latestSummary(id) ? 'ready' : 'stale';
  }

  private blocked(idea: Idea, team: TeamResponse): string | undefined {
    const { me, members, ideaQuorum } = team;
    if (idea.author !== me) return onlyAuthor(idea.author, team, '컨펌할');
    const short = ideaQuorum - members.filter(({ id }) => idea.participants.includes(id)).length;
    if (short > 0) return `참여자가 ${short}명 더 있어야 컨펌할 수 있어요.`;
    const state = this.summaryState(idea);
    if (state === 'writing') return 'AI가 아이디어를 정리하고 있어요. 마치면 컨펌할 수 있어요.';
    return state === 'stale' ? '아이디어를 정리해야 컨펌할 수 있어요.' : undefined;
  }
}

const nameOf = (id: string, { members }: TeamResponse): string =>
  members.find((member) => member.id === id)?.name ?? '나간 사람';

const onlyAuthor = (author: string, team: TeamResponse, what: string): string =>
  `${nameOf(author, team)} 님만 ${what} 수 있어요.`;

function proposed<Form extends Pick<IdeaProposal, 'figma'>>(form: unknown, name: string): Form {
  const proposal = shaped<Form>(form, name);
  if (proposal.figma && !isFigma(proposal.figma)) {
    throw new BadRequestException('Figma 주소는 https://www.figma.com/ 으로 시작해야 해요.');
  }
  return proposal;
}

/** 양식에 적힌 것을 다듬어요. 빈 칸은 적지 않은 것으로 봐요. */
function shaped<Form>(form: unknown, name: string): Form {
  const filled =
    typeof form === 'object' && form !== null
      ? Object.fromEntries(
          Object.entries(form)
            .map(([key, value]): [string, unknown] => [key, typeof value === 'string' ? value.trim() : value])
            .filter(([, value]) => value !== ''),
        )
      : form;
  const errors = shapeErrors(filled, IDEA_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}

/** 화면이 링크로 걸고 나중에 AI가 여는 주소라서 다른 곳은 받지 않아요. */
function isFigma(address: string): boolean {
  const url = URL.parse(address);
  return url?.protocol === 'https:' && /^(www\.)?figma\.com$/.test(url.hostname);
}
