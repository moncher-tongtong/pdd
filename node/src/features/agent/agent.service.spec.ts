import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { SqliteAgentRepository } from '../../infrastructure/sqlite/sqlite-agent.repository.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { teamIn } from '../../../test/base.js';
import { acting } from '../account/account.service.js';
import type { TeamService } from '../team/team.service.js';
import { AgentService } from './agent.service.js';
import type { Agent, Agents } from './interfaces/agents.interface.js';

let root: string;
let team: TeamService;
/** Codex를 쓸 수 없는 까닭이에요. */
let signedOut: string | undefined;
/** 쓸 수 있는지 물은 횟수예요. */
let asked: number;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-agent-'));
  signedOut = undefined;
  asked = 0;
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(root, { recursive: true });
});

function started(): AgentService {
  const database = new ProjectDatabase(join(root, 'pdd.db'));
  team = teamIn(new SharedDatabase(join(root, 'shared.db')));
  const agents = {
    claude: { name: 'Claude Code', blocked: async () => undefined } as Agent,
    codex: {
      name: 'Codex',
      blocked: async () => {
        asked += 1;
        return signedOut;
      },
    } as Agent,
  } satisfies Agents;
  return new AgentService(new SqliteAgentRepository(database), agents, team);
}

describe('일을 맡길 에이전트', () => {
  it('처음에는 Claude가 맡고, 고른 것은 서버를 다시 띄워도 남아요', async () => {
    const service = started();
    expect(service.chosen()).toMatchObject({ id: 'claude', name: 'Claude Code' });
    expect(await service.choose({ agent: 'codex' })).toEqual({
      chosen: 'codex',
      agents: [
        { id: 'claude', name: 'Claude Code' },
        { id: 'codex', name: 'Codex' },
      ],
    });
    expect(started().chosen()).toMatchObject({ id: 'codex', name: 'Codex' });
  });

  it('쓸 수 없는 에이전트는 까닭을 알리고 고르지 못하게 해요', async () => {
    signedOut = '로그인해요';
    const service = started();
    expect((await service.find()).agents[1]).toEqual({ id: 'codex', name: 'Codex', blocked: '로그인해요' });
    await expect(service.choose({ agent: 'codex' })).rejects.toThrow(new ConflictException('로그인해요'));
    await expect(service.choose({ agent: 'gemini' })).rejects.toThrow(BadRequestException);
    expect(service.chosen().id).toBe('claude');
  });

  it('서버를 띄운 사람만 골라요', async () => {
    const service = started();
    const { me, members } = team.addMember({ name: '민지', roles: [], manages: false });
    const owner = members.find(({ id }) => id === me)!.name;
    await acting.run({ member: members[1].id }, async () => {
      const locked = `${owner} 님만 에이전트를 고를 수 있어요.`;
      expect((await service.find()).locked).toBe(locked);
      await expect(service.choose({ agent: 'codex' })).rejects.toThrow(new ForbiddenException(locked));
    });
    expect(service.chosen().id).toBe('claude');
  });

  it('쓸 수 있는지는 잠깐 기억하고, 조금 지나면 다시 물어요', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const service = started();
    await Promise.all([service.find(), service.find()]);
    signedOut = '로그인해요';
    expect((await service.find()).agents[1].blocked).toBeUndefined();
    expect(asked).toBe(1);
    vi.advanceTimersByTime(11_000);
    expect((await service.find()).agents[1].blocked).toBe('로그인해요');
  });
});
