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
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { TaskRepository } from '../task/interfaces/task-repository.interface.js';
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
  private readonly writings = new Map<string, { problem?: string }>();

  constructor(
    private readonly ideaRepository: IdeaRepository,
    private readonly ideaWriter: IdeaWriter,
    private readonly teamService: TeamService,
    private readonly productDefinitionService: ProductDefinitionService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly requestPrdService: RequestPrdService,
    private readonly taskRepository: TaskRepository,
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
    const proposal = shaped<IdeaProposal>(form, 'proposal');
    if (proposal.figma && !isFigma(proposal.figma)) {
      throw new BadRequestException('Figma 주소는 https://www.figma.com/ 으로 시작해야 해요.');
    }
    const place = proposal.place && this.named(proposal.place);
    const { me } = this.teamService.find();
    const id = randomUUID().slice(0, 8);
    this.ideaRepository.add({ ...proposal, place, id, author: me, createdAt: now() });
    this.ideaRepository.join(id, me);
    return this.summarize(id);
  }

  addOpinion(id: string, form: unknown): IdeaResponse {
    this.unconfirmed(id);
    const { text } = shaped<Pick<Opinion, 'text'>>(form, 'opinion');
    this.ideaRepository.addOpinion(id, { author: this.teamService.find().me, text, createdAt: now() });
    return this.summarize(id);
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

  /** 모인 의견을 정리하기 시작해요. 앞서 정리하던 것이 있으면 버려요. */
  summarize(id: string): IdeaResponse {
    void this.write(this.unconfirmed(id));
    return this.one(id);
  }

  /** PRD를 쓸 요청을 열고 에이전트가 먼저 묻게 해요. */
  confirm(id: string, form: unknown): IdeaResponse {
    const idea = this.unconfirmed(id);
    const { deployNow } = shaped<{ deployNow: boolean }>(form, 'confirmation');
    const team = this.teamService.find();
    if (idea.author !== team.me) throw new ForbiddenException(this.blocked(idea, team));
    const blocked = this.blocked(idea, team);
    if (blocked) throw new ConflictException(blocked);
    const { label, figma } = idea;
    this.featureRequestService.open({ id, label, figma, deployNow, idea: this.brief(idea, team) });
    this.ideaRepository.confirm(id, { member: team.me, createdAt: now() });
    this.requestChatService.ask(id);
    return this.one(id);
  }

  private async write({ id, label, body, figma, place, opinions }: Idea): Promise<void> {
    const team = this.teamService.find();
    const writing: { problem?: string } = {};
    this.writings.set(id, writing);
    try {
      const said = opinions.map(({ author, text }) => ({ author: nameOf(author, team), text }));
      const summary = await this.ideaWriter.write({ label, body, figma, place, opinions: said }, SCHEMA);
      if (this.writings.get(id) !== writing) return;
      const errors = shapeErrors(summary, IDEA_SPECS, 'summary', '$');
      if (errors.length) throw new Error(`정리한 모양이 맞지 않아요.\n${errors.join('\n')}`);
      this.ideaRepository.addSummary(id, opinions.length, summary as IdeaSummary);
      this.writings.delete(id);
    } catch (error) {
      writing.problem = (error as Error).message;
    }
  }

  /** PRD를 쓰는 에이전트는 아이디어를 보지 않아서 모인 말과 컨펌한 정리를 모두 옮겨 줘요. */
  private brief({ id, body, place, opinions }: Idea, team: TeamResponse): string {
    const { problem, proposal, effect, agreed, open } = this.ideaRepository.latestSummary(id)!.summary;
    const lines = (title: string, items: string[]): string[] =>
      items.length ? [`${title}\n${items.map((item) => `- ${item}`).join('\n')}`] : [];
    return [
      ...(place ? [`맵에서 고른 ${PLACES[place.kind]}: ${place.label}`] : []),
      body,
      ...lines(
        '모인 의견',
        opinions.map(({ author, text }) => `${nameOf(author, team)}: ${text}`),
      ),
      ...lines('컨펌한 정리', [
        ...(problem ? [`문제: ${problem}`] : []),
        `제안: ${proposal}`,
        ...(effect ? [`기대: ${effect}`] : []),
        ...agreed,
      ]),
      ...lines('더 이야기할 것', open),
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

  private told(idea: Idea, team: TeamResponse): IdeaResponse {
    const { confirmation, author, opinions, participants, ...rest } = idea;
    return {
      ...rest,
      author: nameOf(author, team),
      mine: author === team.me,
      stage: this.stage(idea),
      opinions: opinions.map((opinion) => ({ ...opinion, author: nameOf(opinion.author, team) })),
      participants: participants.map((member) => nameOf(member, team)),
      joined: participants.includes(team.me),
      summaryState: this.summaryState(idea),
      summary: this.ideaRepository.latestSummary(idea.id)?.summary,
      problem: this.writings.get(idea.id)?.problem,
      blocked: confirmation ? undefined : this.blocked(idea, team),
      confirmedBy: confirmation && nameOf(confirmation.member, team),
    };
  }

  /** 확정한 뒤에 다시 이야기해서 정할 것이 생겼으면 PRD를 쓰는 중으로 돌아가요. */
  private stage({ id, confirmation }: Idea): IdeaResponse['stage'] {
    if (!confirmation) return 'gathering';
    const last = this.taskRepository
      .findAll()
      .findLast((task) => task.requestId === id && task.kind === 'prd');
    if (last?.state === 'waiting') return 'deciding';
    return last?.state === 'approved' && !this.requestPrdService.find(id).left.length
      ? 'settled'
      : 'drafting';
  }

  private summaryState({ id, opinions }: Idea): IdeaResponse['summaryState'] {
    const writing = this.writings.get(id);
    if (writing && !writing.problem) return 'writing';
    return this.ideaRepository.latestSummary(id)?.opinions === opinions.length ? 'ready' : 'stale';
  }

  private blocked(idea: Idea, team: TeamResponse): string | undefined {
    const { me, members, ideaQuorum } = team;
    if (idea.author !== me) return `${nameOf(idea.author, team)} 님만 컨펌할 수 있어요.`;
    const short = ideaQuorum - members.filter(({ id }) => idea.participants.includes(id)).length;
    if (short > 0) return `참여자가 ${short}명 더 있어야 컨펌할 수 있어요.`;
    const state = this.summaryState(idea);
    if (state === 'writing') return 'AI가 의견을 정리하고 있어요. 마치면 컨펌할 수 있어요.';
    return state === 'stale' ? '마지막 의견까지 정리해야 컨펌할 수 있어요.' : undefined;
  }
}

const nameOf = (id: string, { members }: TeamResponse): string =>
  members.find((member) => member.id === id)?.name ?? '나간 사람';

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
