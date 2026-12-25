import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import { Place } from '../../place.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import { Mac } from '../runner/interfaces/mac.interface.js';
import { notManager, TeamService } from '../team/team.service.js';
import { AGENT_NAMES, AGENT_SPECS, AGENTS, EFFORTS, JOBS, OFFER_MS } from './constants/agent.constant.js';
import type { AgentChoice, AgentId, AgentJob, AgentSetting } from './entities/agent.entity.js';
import { AgentRepository } from './interfaces/agent-repository.interface.js';
import type { AgentOptionsResponse, AgentResponse } from './interfaces/agent-response.interface.js';
import { Agents } from './interfaces/agents.interface.js';
import type { AgentOffer, Assignment, Chosen } from './interfaces/agents.interface.js';

/** 이 프로젝트의 일마다 어느 에이전트에게 어떻게 맡길지 정해요. */
@Injectable()
export class AgentService {
  /** 물어본 사람마다예요. */
  private readonly asked = new Map<string, { at: number; away?: string; offers: Promise<Offers> }>();

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agents: Agents,
    private readonly teamService: TeamService,
    private readonly mac: Mac,
    private readonly place: Place,
    private readonly featureSwitchService: FeatureSwitchService,
  ) {}

  /** `person`이 시킨 일을 할 에이전트예요. 일을 시작할 때 한 번만 불러요. 도중에 다시 고르거나 운영자가 꺼도 시작한 에이전트가 마쳐야 해요. */
  chosen<Job extends AgentJob>(job: Job, person: string | undefined): Chosen<Job> {
    const project = this.latest(job);
    const own = person === undefined ? {} : this.agentRepository.own(person, job);
    const { agent, model, effort } = own.choice ?? project.choice;
    const off = this.off(agent);
    if (off) throw new ConflictException(off);
    const guides = [project.guide, own.guide].filter((guide) => guide !== undefined);
    return this.again(job, person, { agent, options: { model, effort, guides } });
  }

  /** 하다가 끊긴 일을 `chosen`이 골랐던 그대로 다시 맡겨요. */
  again<Job extends AgentJob>(
    job: Job,
    person: string | undefined,
    { agent, options }: Assignment,
  ): Chosen<Job> {
    return { agent, options, worker: this.agents.of(person, options)[agent][job] };
  }

  async find(): Promise<AgentResponse> {
    const offers = await this.offers();
    const team = this.teamService.find();
    return {
      jobs: JOBS.map((id) => {
        const [project, mine] = [this.latest(id), this.agentRepository.own(team.me, id)];
        return {
          id,
          project: { ...project, options: optionsOf(project.choice, offers) },
          mine: { ...mine, options: mine.choice && optionsOf(mine.choice, offers) },
          problem: mine.choice
            ? problemOf(mine.choice, offers, '다른 모델을 골라 주세요.')
            : problemOf(project.choice, offers, '내 설정에서 에이전트와 모델을 골라 주세요.'),
        };
      }),
      agents: AGENTS.map((id) => ({ id, name: AGENT_NAMES[id], blocked: offers[id].blocked })),
      locked: notManager(team, EDITING),
    };
  }

  async choose(form: unknown): Promise<AgentResponse> {
    const { job, choice, guide } = asked(form);
    const offers = await this.offers();
    // Mac의 답을 기다리는 사이에 관리자가 아니게 됐을 수도 있어요.
    const team = this.teamService.find();
    const locked = notManager(team, EDITING);
    if (locked) throw new ForbiddenException(locked);
    const before = this.latest(job).choice;
    this.agentRepository.add(job, { choice: choice && settled(choice, before, offers), guide }, team.me);
    return this.find();
  }

  async chooseMine(form: unknown): Promise<AgentResponse> {
    const { job, choice, guide } = asked(form);
    const offers = await this.offers();
    const { me } = this.teamService.find();
    if (!this.teamService.member(me)) throw new NotFoundException('이미 프로젝트에서 나갔어요.');
    const before = this.agentRepository.own(me, job).choice;
    this.agentRepository.keepOwn(me, job, { choice: choice && settled(choice, before, offers), guide });
    return this.find();
  }

  private latest(job: AgentJob): AgentSetting & { choice: AgentChoice } {
    return { choice: { agent: AGENTS[0] }, ...this.agentRepository.latest(job) };
  }

  /** 운영자가 꺼 둔 에이전트면 그 까닭이에요. */
  private off(id: AgentId): string | undefined {
    return id === 'codex' ? this.featureSwitchService.blocked(id, this.place.organization) : undefined;
  }

  private async offers(): Promise<Offers> {
    const { claude, codex } = await this.offered();
    return { claude, codex: { ...codex, blocked: this.off('codex') ?? codex.blocked } };
  }

  /** 명령을 띄워서 묻는 것이라 화면을 그릴 때마다 묻지 않게 잠깐 기억해요. 보는 사람의 일을 할 Mac이 켜지거나 꺼지면 바로 다시 물어요. */
  private offered(): Promise<Offers> {
    const { me } = this.teamService.find();
    const at = Date.now();
    const away = this.mac.away(this.place.id, me);
    const last = this.asked.get(me);
    if (last && away === last.away && at - last.at <= OFFER_MS) return last.offers;
    const offers = Promise.all([this.agents.offer(me, 'claude'), this.agents.offer(me, 'codex')]).then(
      ([claude, codex]) => ({ claude, codex }),
    );
    this.asked.set(me, { at, away, offers });
    return offers;
  }
}

type Offers = Record<AgentId, AgentOffer>;

const EDITING = '프로젝트의 에이전트 설정을 바꿀';

/** 모델을 고르지 않았으면 기본 모델의 깊이예요. 고른 모델이 없어졌으면 없어요. */
const effortsOf = (model: string | undefined, { efforts, models }: AgentOffer): string[] =>
  model === undefined ? efforts : (models.find(({ id }) => id === model)?.efforts ?? []);

const isMissing = (model: string | undefined, { models }: AgentOffer): model is string =>
  model !== undefined && !models.some(({ id }) => id === model);

function optionsOf({ agent, model, effort }: AgentChoice, offers: Offers): AgentOptionsResponse {
  const offer = offers[agent];
  const models = offer.models.map(({ id, name }) => ({ id, name }));
  if (isMissing(model, offer)) models.push({ id: model, name: model });
  const efforts = effortsOf(model, offer);
  // 끝없이 일하는 깊이처럼 서버가 모르는 것은 고르게 하지 않아요.
  return { models, efforts: EFFORTS.filter((known) => known === effort || efforts.includes(known)) };
}

/** 어떤 모델이 있는지 듣지 못했으면 쓸 수 없다고 하지 않아요. */
const problemOf = ({ agent, model }: AgentChoice, offers: Offers, todo: string): string | undefined =>
  offers[agent].models.length && isMissing(model, offers[agent])
    ? `${noModel(agent, model)} ${todo}`
    : undefined;

const noModel = (agent: AgentId, model: string): string =>
  `연결한 Mac의 ${AGENT_NAMES[agent]}에서는 ${model} 모델을 쓸 수 없어요.`;

function asked(form: unknown): AgentSetting & { job: AgentJob } {
  const setting = tidied(form);
  const errors = shapeErrors(setting, AGENT_SPECS, 'setting', '$');
  if (errors.length) throw new BadRequestException(errors);
  return setting as AgentSetting & { job: AgentJob };
}

/** 바꾼 것만 쓸 수 있는지 봐요. 그래야 Mac이 꺼져 있어도 글은 고칠 수 있어요. 어떤 모델이 있는지 듣지 못했으면 깊이는 고른 대로 둬요. */
function settled(choice: AgentChoice, before: AgentChoice | undefined, offers: Offers): AgentChoice {
  if (isDeepStrictEqual(choice, before)) return choice;
  const { agent, model, effort } = choice;
  const offer = offers[agent];
  if (offer.blocked) throw new ConflictException(offer.blocked);
  const isKept = agent === before?.agent && model === before.model;
  if (!isKept && isMissing(model, offer)) throw new ConflictException(noModel(agent, model));
  const isKnown = !offer.models.length || (effort && effortsOf(model, offer).includes(effort));
  return { agent, model, effort: isKnown ? effort : undefined };
}
