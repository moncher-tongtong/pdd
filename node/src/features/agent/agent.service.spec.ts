import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { SqliteAgentRepository } from '../../infrastructure/sqlite/sqlite-agent.repository.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { ALL_ON, MANAGER, NO_MAC, teamIn } from '../../../test/base.js';
import { Place } from '../../place.js';
import { acting } from '../account/account.service.js';
import type { TeamService } from '../team/team.service.js';
import { AgentService } from './agent.service.js';
import type { Agent } from './interfaces/agents.interface.js';

let root: string;
let team: TeamService;
/** Codex를 쓸 수 없는 까닭이에요. */
let signedOut: string | undefined;
/** 쓸 수 있는지 물을 때마다 누구의 Mac에 물었는지예요. */
let asked: (string | undefined)[];
/** 이은 Mac에 지금 일을 시킬 수 없는 까닭이에요. */
let away: string | undefined;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-agent-'));
  signedOut = undefined;
  asked = [];
  away = undefined;
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(root, { recursive: true });
});

function started(): AgentService {
  const database = new ProjectDatabase(join(root, 'pdd.db'));
  team = teamIn(new SharedDatabase(join(root, 'shared.db')));
  const agents = (person?: string) => ({
    claude: { name: 'Claude Code', blocked: async () => undefined } as Agent,
    codex: {
      name: 'Codex',
      blocked: async () => {
        asked.push(person);
        return signedOut;
      },
    } as Agent,
  });
  const mac = { ...NO_MAC, away: () => away };
  const place = new Place('shop', 'maker', root);
  return new AgentService(new SqliteAgentRepository(database), { of: agents }, team, mac, place, ALL_ON);
}

describe('일을 맡길 에이전트', () => {
  it('처음에는 Claude가 맡고, 고른 것은 서버를 다시 띄워도 남아요', async () => {
    const service = started();
    expect(service.chosen(MANAGER)).toMatchObject({ id: 'claude', name: 'Claude Code' });
    expect(await service.choose({ agent: 'codex' })).toEqual({
      chosen: 'codex',
      agents: [
        { id: 'claude', name: 'Claude Code' },
        { id: 'codex', name: 'Codex' },
      ],
    });
    expect(started().chosen(MANAGER)).toMatchObject({ id: 'codex', name: 'Codex' });
  });

  it('쓸 수 없는 에이전트는 까닭을 알리고 고르지 못하게 해요', async () => {
    signedOut = '로그인해요';
    const service = started();
    expect((await service.find()).agents[1]).toEqual({ id: 'codex', name: 'Codex', blocked: '로그인해요' });
    await expect(service.choose({ agent: 'codex' })).rejects.toThrow(new ConflictException('로그인해요'));
    await expect(service.choose({ agent: 'gemini' })).rejects.toThrow(BadRequestException);
    expect(service.chosen(MANAGER).id).toBe('claude');
  });

  it('프로젝트의 관리자만 골라요', async () => {
    const service = started();
    const [{ name: owner }] = team.find().members;
    const { id: member } = team.addMember({ name: '민지', roles: [], manages: false });
    await acting.run({ member }, async () => {
      const locked = `${owner} 님만 에이전트를 고를 수 있어요.`;
      expect((await service.find()).locked).toBe(locked);
      await expect(service.choose({ agent: 'codex' })).rejects.toThrow(new ForbiddenException(locked));
    });
    expect(service.chosen(MANAGER).id).toBe('claude');
  });

  it('Mac의 답을 기다리는 사이에 관리자가 아니게 되면 고르지 못해요', async () => {
    const service = started();
    const { id: member } = team.addMember({ name: '민지', roles: [], manages: true });
    const choosing = acting.run({ member }, () => service.choose({ agent: 'codex' }));
    team.editMember(member, { roles: [], manages: false });
    await expect(choosing).rejects.toThrow(ForbiddenException);
    expect(service.chosen(MANAGER).id).toBe('claude');
  });

  it('쓸 수 있는지는 사람마다 잠깐 기억하고, 조금 지나거나 Mac이 켜지면 다시 물어요', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const service = started();
    await Promise.all([service.find(), service.find()]);
    signedOut = '로그인해요';
    expect((await service.find()).agents[1].blocked).toBeUndefined();
    expect(asked).toEqual([MANAGER]);
    vi.advanceTimersByTime(11_000);
    expect((await service.find()).agents[1].blocked).toBe('로그인해요');
    [signedOut, away] = [undefined, 'Mac의 Nod를 켜요'];
    await service.find();
    away = undefined;
    expect((await service.find()).agents[1].blocked).toBeUndefined();
    expect(asked).toHaveLength(4);
    const { id: member } = team.addMember({ name: '민지', roles: [], manages: false });
    await acting.run({ member }, () => service.find());
    expect(asked.at(-1)).toBe(member);
  });
});
