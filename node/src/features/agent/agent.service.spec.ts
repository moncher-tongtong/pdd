import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SqliteAgentRepository } from '../../infrastructure/sqlite/sqlite-agent.repository.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { ALL_ON, MANAGER, NO_MAC, teamIn } from '../../../test/base.js';
import { Place } from '../../place.js';
import { acting } from '../account/account.service.js';
import type { TeamService } from '../team/team.service.js';
import { AgentService } from './agent.service.js';
import { JOBS } from './constants/agent.constant.js';
import type { AgentId, AgentJob, AgentSetting } from './entities/agent.entity.js';
import type { AgentJobResponse, AgentResponse } from './interfaces/agent-response.interface.js';
import type { Agent, AgentOffer, AgentOptions } from './interfaces/agents.interface.js';

const CLAUDE = {
  efforts: ['low', 'high'],
  models: [
    { id: 'opus', name: 'Opus', efforts: ['low', 'high', 'max'] },
    { id: 'haiku', name: 'Haiku', efforts: [] },
  ],
} satisfies AgentOffer;
const NOTHING = { efforts: [], models: [] };

let root: string;
let team: TeamService;
let offers: Record<AgentId, AgentOffer>;
/** 고를 수 있는 것을 물을 때마다 누구의 Mac에 물었는지예요. */
let asked: string[];
/** 연결한 Mac에 지금 일을 시킬 수 없는 까닭이에요. */
let away: string | undefined;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-agent-'));
  offers = { claude: CLAUDE, codex: NOTHING };
  asked = [];
  away = undefined;
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(root, { recursive: true });
});

function started(): AgentService {
  const shared = new SharedDatabase(join(root, 'shared.db'));
  team = teamIn(shared);
  const place = new Place('shop', 'maker', root);
  const repository = new SqliteAgentRepository(new ProjectDatabase(join(root, 'pdd.db')), shared, place.id);
  const working = (agent: AgentId, person: string | undefined, options: AgentOptions): Agent => {
    const told = (job: AgentJob): unknown => ({ told: [agent, job, person, options] });
    return Object.fromEntries(JOBS.map((job) => [job, told(job)])) as unknown as Agent;
  };
  const agents = {
    of: (person: string | undefined, options: AgentOptions) => ({
      claude: working('claude', person, options),
      codex: working('codex', person, options),
    }),
    offer: async (person: string, agent: AgentId) => {
      if (agent === 'claude') asked.push(person);
      return offers[agent];
    },
  };
  return new AgentService(repository, agents, team, { ...NO_MAC, away: () => away }, place, ALL_ON);
}

const joined = (manages = false): string => team.addMember({ name: '민지', roles: [], manages }).id;

const job = 'chat';
/** 대화의 설정이에요. */
const chatIn = ({ jobs }: AgentResponse): AgentJobResponse => jobs.find(({ id }) => id === job)!;

describe('프로젝트의 AI 설정', () => {
  it('처음에는 Claude가 기본값으로 맡고, 정한 것은 서버를 다시 띄워도 남아요', async () => {
    const service = started();
    expect(service.chosen(job, MANAGER)).toEqual({
      agent: 'claude',
      options: { guides: [] },
      worker: { told: ['claude', job, MANAGER, { guides: [] }] },
    });
    const setting = {
      choice: { agent: 'claude', model: 'opus', effort: 'max' },
      guide: '짧게 답해요.',
    } satisfies AgentSetting;
    const answer = await service.choose({ job, ...setting });
    expect(answer.agents).toEqual([
      { id: 'claude', name: 'Claude Code' },
      { id: 'codex', name: 'Codex' },
    ]);
    expect(chatIn(answer)).toEqual({
      id: job,
      project: {
        ...setting,
        options: {
          models: [
            { id: 'opus', name: 'Opus' },
            { id: 'haiku', name: 'Haiku' },
          ],
          efforts: ['low', 'high', 'max'],
        },
      },
      mine: {},
    });
    const options = { model: 'opus', effort: 'max', guides: ['짧게 답해요.'] };
    expect(started().chosen(job, MANAGER)).toEqual({
      agent: 'claude',
      options,
      worker: { told: ['claude', job, MANAGER, options] },
    });
  });

  it('일마다 따로 정해서, 하나를 바꿔도 다른 일은 그대로예요', async () => {
    const service = started();
    await service.choose({ job: 'build', choice: { agent: 'codex' }, guide: '테스트를 먼저 써요.' });
    await service.chooseMine({ job: 'prd', choice: { agent: 'claude', model: 'haiku' } });
    const { jobs } = await service.chooseMine({ job: 'build', guide: '작게 나눠요.' });
    expect(jobs).toMatchObject([
      { id: 'idea', project: { choice: { agent: 'claude' } }, mine: {} },
      { id: 'chat', project: { choice: { agent: 'claude' } }, mine: {} },
      { id: 'prd', project: { choice: { agent: 'claude' } }, mine: { choice: { model: 'haiku' } } },
      { id: 'build', project: { choice: { agent: 'codex' } }, mine: { guide: '작게 나눠요.' } },
    ]);
    expect(JOBS.map((id) => service.chosen(id, MANAGER).worker)).toEqual([
      { told: ['claude', 'idea', MANAGER, { guides: [] }] },
      { told: ['claude', 'chat', MANAGER, { guides: [] }] },
      { told: ['claude', 'prd', MANAGER, { model: 'haiku', guides: [] }] },
      { told: ['codex', 'build', MANAGER, { guides: ['테스트를 먼저 써요.', '작게 나눠요.'] }] },
    ]);
  });

  it('쓸 수 없는 것은 까닭을 알리고 고르지 못하게 해요', async () => {
    offers.codex = { blocked: '로그인해요', ...NOTHING };
    const service = started();
    expect((await service.find()).agents[1]).toMatchObject({ id: 'codex', blocked: '로그인해요' });
    const choose = (choice: object): Promise<unknown> => service.choose({ job, choice });
    await expect(choose({ agent: 'codex' })).rejects.toThrow(new ConflictException('로그인해요'));
    await expect(choose({ agent: 'claude', model: 'gpt' })).rejects.toThrow(
      'Claude Code에서는 gpt 모델을 쓸 수 없어요.',
    );
    for (const wrong of [{ agent: 'gemini' }, { agent: 'claude', effort: 'ultra' }, {}])
      await expect(choose(wrong)).rejects.toThrow(BadRequestException);
    for (const form of [{}, { job: 'deploy' }])
      await expect(service.chooseMine(form)).rejects.toThrow(BadRequestException);
    expect(service.chosen(job, MANAGER).agent).toBe('claude');
  });

  it('에이전트가 알려 준 깊이 중에 아는 것만 고르게 해요', async () => {
    offers.codex = {
      efforts: ['medium', 'low', 'ultra'],
      models: [{ id: 'gpt', name: 'GPT', efforts: ['persistent', 'max'] }],
    };
    const service = started();
    const efforts = async (choice: object): Promise<unknown> =>
      chatIn(await service.choose({ job, choice })).project.options?.efforts;
    expect(await efforts({ agent: 'codex' })).toEqual(['low', 'medium']);
    expect(await efforts({ agent: 'codex', model: 'gpt' })).toEqual(['max']);
  });

  it('고른 모델에 없는 깊이는 기본값으로 바꿔요', async () => {
    const service = started();
    const chosen = async (choice: object): Promise<unknown> =>
      chatIn(await service.choose({ job, choice })).project.choice;
    expect(await chosen({ agent: 'claude', model: 'haiku', effort: 'high' })).toEqual({
      agent: 'claude',
      model: 'haiku',
    });
    expect(await chosen({ agent: 'claude', effort: 'max' })).toEqual({ agent: 'claude' });
    expect(await chosen({ agent: 'claude', effort: 'high' })).toEqual({ agent: 'claude', effort: 'high' });
  });

  it('Mac이 꺼져 있거나 고른 모델이 없어져도 글은 고쳐요', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const service = started();
    const choice = { agent: 'claude', model: 'opus', effort: 'max' };
    await service.choose({ job, choice });
    offers.claude = { blocked: 'Mac의 Nod를 켜요', ...NOTHING };
    vi.advanceTimersByTime(11_000);
    expect(chatIn(await service.choose({ job, choice, guide: '짧게' })).project).toEqual({
      choice,
      guide: '짧게',
      options: { models: [{ id: 'opus', name: 'opus' }], efforts: ['max'] },
    });
    offers.claude = { ...CLAUDE, models: [CLAUDE.models[1]] };
    vi.advanceTimersByTime(11_000);
    const { project, problem } = chatIn(await service.choose({ job, choice, guide: '' }));
    expect(project).toMatchObject({ choice, options: { models: [{ id: 'haiku' }, { id: 'opus' }] } });
    expect(project.guide).toBeUndefined();
    expect(problem).toContain('opus 모델을 쓸 수 없어요');
  });

  it('어떤 모델이 있는지 듣지 못했으면 쓰던 모델의 깊이만 바꿔요', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const service = started();
    await service.choose({ job, choice: { agent: 'claude', model: 'opus', effort: 'max' } });
    offers.claude = NOTHING;
    vi.advanceTimersByTime(11_000);
    const { project, problem } = chatIn(
      await service.choose({ job, choice: { agent: 'claude', model: 'opus', effort: 'low' } }),
    );
    expect(project.choice).toEqual({ agent: 'claude', model: 'opus', effort: 'low' });
    expect(problem).toBeUndefined();
    await expect(service.choose({ job, choice: { agent: 'claude', model: 'haiku' } })).rejects.toThrow(
      'haiku 모델을 쓸 수 없어요',
    );
  });

  it('프로젝트의 관리자만 바꿔요', async () => {
    const service = started();
    const [{ name: owner }] = team.find().members;
    await acting.run({ member: joined() }, async () => {
      const locked = `${owner} 님만 프로젝트의 에이전트 설정을 바꿀 수 있어요.`;
      expect((await service.find()).locked).toBe(locked);
      const setting = { job, choice: { agent: 'codex' } };
      await expect(service.choose(setting)).rejects.toThrow(new ForbiddenException(locked));
    });
    expect(service.chosen(job, MANAGER).agent).toBe('claude');
  });

  it('Mac의 답을 기다리는 사이에 관리자가 아니게 되면 바꾸지 못해요', async () => {
    const service = started();
    const member = joined(true);
    const choosing = acting.run({ member }, () => service.choose({ job, choice: { agent: 'codex' } }));
    team.editMember(member, { roles: [], manages: false });
    await expect(choosing).rejects.toThrow(ForbiddenException);
    expect(service.chosen(job, MANAGER).agent).toBe('claude');
  });

  it('고를 수 있는 것은 사람마다 잠깐 기억하고, 조금 지나거나 Mac이 켜지면 다시 물어요', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const service = started();
    await Promise.all([service.find(), service.find()]);
    offers.codex = { blocked: '로그인해요', ...NOTHING };
    expect((await service.find()).agents[1].blocked).toBeUndefined();
    expect(asked).toEqual([MANAGER]);
    vi.advanceTimersByTime(11_000);
    expect((await service.find()).agents[1].blocked).toBe('로그인해요');
    offers.codex = NOTHING;
    away = 'Mac의 Nod를 켜요';
    await service.find();
    away = undefined;
    expect((await service.find()).agents[1].blocked).toBeUndefined();
    expect(asked).toHaveLength(4);
    const member = joined();
    await acting.run({ member }, () => service.find());
    expect(asked.at(-1)).toBe(member);
  });
});

describe('내 AI 설정', () => {
  it('관리자가 아니어도 정하고, 내가 시킨 일에만 써요', async () => {
    const service = started();
    await service.choose({ job, choice: { agent: 'claude', model: 'haiku' }, guide: '짧게 답해요.' });
    const member = joined();
    const mine = { choice: { agent: 'claude', model: 'opus' }, guide: '자세히 답해요.' };
    await acting.run({ member }, async () => {
      expect(chatIn(await service.chooseMine({ job, ...mine }))).toMatchObject({
        project: { guide: '짧게 답해요.' },
        mine,
      });
    });
    const again = started();
    expect(again.chosen(job, member).worker).toEqual({
      told: ['claude', job, member, { model: 'opus', guides: ['짧게 답해요.', '자세히 답해요.'] }],
    });
    for (const other of [MANAGER, undefined])
      expect(again.chosen(job, other).worker).toEqual({
        told: ['claude', job, other, { model: 'haiku', guides: ['짧게 답해요.'] }],
      });
  });

  it('프로젝트에서 나가면 남지 않아서, 올려 둔 기능은 프로젝트의 것으로 만들어요', async () => {
    const service = started();
    const member = joined();
    await acting.run({ member }, () =>
      service.chooseMine({ job, choice: { agent: 'codex' }, guide: '길게' }),
    );
    team.removeMember(member);
    expect(service.chosen(job, member).worker).toEqual({ told: ['claude', job, member, { guides: [] }] });
  });

  it('Mac의 답을 기다리는 사이에 프로젝트에서 나가면 남기지 않아요', async () => {
    const service = started();
    const member = joined();
    const choosing = acting.run({ member }, () => service.chooseMine({ job, guide: '길게' }));
    team.removeMember(member);
    await expect(choosing).rejects.toThrow(NotFoundException);
    expect(service.chosen(job, member).options.guides).toEqual([]);
  });

  it('고른 것을 비우면 다시 프로젝트의 것을 따르고, 적은 글은 남아요', async () => {
    const service = started();
    await service.chooseMine({ job, choice: { agent: 'codex' }, guide: '자세히' });
    expect(service.chosen(job, MANAGER).agent).toBe('codex');
    expect(chatIn(await service.chooseMine({ job, guide: '자세히' })).mine).toEqual({ guide: '자세히' });
    expect(service.chosen(job, MANAGER).worker).toEqual({
      told: ['claude', job, MANAGER, { guides: ['자세히'] }],
    });
  });

  it('프로젝트의 모델을 내 Mac에서 쓸 수 없으면 알리고, 내가 다른 것을 고르면 알리지 않아요', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const service = started();
    await service.choose({ job, choice: { agent: 'claude', model: 'opus' } });
    offers.claude = { ...CLAUDE, models: [CLAUDE.models[1]] };
    vi.advanceTimersByTime(11_000);
    expect(chatIn(await service.find()).problem).toBe(
      '연결한 Mac의 Claude Code에서는 opus 모델을 쓸 수 없어요. 내 설정에서 에이전트와 모델을 골라 주세요.',
    );
    const chosen = await service.chooseMine({ job, choice: { agent: 'claude', model: 'haiku' } });
    expect(chatIn(chosen).problem).toBeUndefined();
  });
});
