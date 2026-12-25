import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteProductDefinitionRepository } from '../../infrastructure/sqlite/sqlite-product-definition.repository.js';
import { SqliteIdeaRepository } from '../../infrastructure/sqlite/sqlite-idea.repository.js';
import { choosing, FROM_IDEA, teamIn } from '../../../test/base.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import type { TaskService } from '../task/task.service.js';
import type { TeamService } from '../team/team.service.js';
import type { IdeaSummary } from './entities/idea.entity.js';
import { IdeaService } from './idea.service.js';
import type { IdeaResponse } from './interfaces/idea-response.interface.js';
import type { IdeaSource } from './interfaces/idea-writer.interface.js';

const SUMMARY: IdeaSummary = {
  problem: '혼자만 봐요.',
  proposal: '사진을 친구에게 보내요.',
};
const NOT_FIGMA = expect.objectContaining({
  response: expect.objectContaining({ message: [expect.stringContaining('Figma 주소')] }),
});
const PROPOSAL = { label: '공유', body: '사진을 보내고 싶어요.' };

let root: string;
let database: ProjectDatabase;
let repository: SqliteIdeaRepository;
let team: TeamService;
let requests: FeatureRequestService;
let ideas: IdeaService;
/** 에이전트에게 정리하라고 준 것과 그 답을 정하는 함수예요. */
let writings: { source: IdeaSource; finish: (summary: unknown) => void; fail: (reason: Error) => void }[];
/** 에이전트가 먼저 묻기 시작한 요청이에요. */
let asked: string[];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-idea-'));
  database = new ProjectDatabase(join(root, 'pdd.db'));
  repository = new SqliteIdeaRepository(database);
  team = teamIn(new SharedDatabase(join(root, 'shared.db')));
  requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  writings = [];
  asked = [];
  ideas = started();
});
afterEach(() => rmSync(root, { recursive: true }));

function started(): IdeaService {
  const write = (source: IdeaSource): Promise<unknown> =>
    new Promise((finish, fail) => writings.push({ source, finish, fail }));
  const chat = {
    ask: (id: string) => void asked.push(id),
  } as unknown as RequestChatService;
  const tasks = { prdStage: () => 'deciding' } as unknown as TaskService;
  const definitions = new ProductDefinitionService(new SqliteProductDefinitionRepository(database));
  definitions.receive({
    lines: [{ id: 'photo', label: '사진' }],
    products: [{ id: 'share', line: 'photo', label: '나누기' }],
    features: [{ id: 'send', product: 'share', label: '보내기' }],
  });
  const agents = choosing(() => ({ agent: 'claude', idea: { write } }));
  return new IdeaService(repository, agents, team, definitions, requests, chat, tasks);
}
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
async function summarized(summary: unknown = SUMMARY): Promise<IdeaResponse> {
  writings.at(-1)!.finish(summary);
  await settled();
  return ideas.list()[0];
}

describe('아이디어', () => {
  it('올린 사람은 참여자가 되고, 의견을 더해도 처음 적은 것을 정리한 그대로예요', async () => {
    const { name } = team.find().members[0];
    const { id, ...idea } = ideas.propose({ ...PROPOSAL, label: ' 공유 ', figma: ' ' });
    expect(idea).toMatchObject({ label: '공유', author: name, participants: [name], joined: true });
    expect(idea.summarizingSince).toBeGreaterThan(0);
    expect(idea).not.toHaveProperty('figma');
    expect(await summarized()).toMatchObject({
      summary: SUMMARY,
      summarizingSince: undefined,
    });
    expect(ideas.addOpinion(id, { text: '친구에게만요' })).toMatchObject({
      opinions: [{ author: name, text: '친구에게만요', dropped: false }],
      summary: SUMMARY,
      blocked: undefined,
    });
    expect(writings).toHaveLength(1);
    expect(started().list()).toEqual(ideas.list());
  });

  it('올린 사람만 의견을 빼거나 다시 넣고, 뺀 의견은 PRD로 넘어가지 않아요', async () => {
    const { id } = ideas.propose(PROPOSAL);
    await summarized();
    for (const text of ['친구에게만요', '유료로 해요', '하루에 한 번만요']) ideas.addOpinion(id, { text });
    const [, paid, daily] = ideas.list()[0].opinions;
    ideas.dropOpinion(id, paid.id, true);
    ideas.dropOpinion(id, daily.id, true);
    expect(ideas.dropOpinion(id, daily.id, false).opinions.map(({ dropped }) => dropped)).toEqual([
      false,
      true,
      false,
    ]);
    expect(() => ideas.dropOpinion(id, 99, true)).toThrow(NotFoundException);
    ideas.confirm(id);
    expect(repository.findAll()[0].confirmation?.roles).toEqual(['CEO', 'CTO', 'CFO']);
    const { idea } = requests.find(id);
    for (const kept of ['친구에게만요', '하루에 한 번만요']) expect(idea).toContain(kept);
    expect(idea).not.toContain('유료로 해요');

    const author = team.addMember({ name: '민지', roles: [], manages: false }).id;
    repository.add({ ...PROPOSAL, id: 'a', author, createdAt: 1 });
    const [{ id: said }] = ideas.addOpinion('a', { text: '좋아요' }).opinions;
    expect(() => ideas.dropOpinion('a', said, true)).toThrow('민지 님만 의견을 제외할 수 있어요.');
    expect(() => ideas.edit('a', PROPOSAL)).toThrow('민지 님만 수정할 수 있어요.');
    expect(() => ideas.remove('a')).toThrow('민지 님만 지울 수 있어요.');
    expect(ideas.list().map(({ actions }) => actions)).toEqual([
      [],
      [
        { kind: 'confirm', blocked: '민지 님만 컨펌할 수 있어요.' },
        { kind: 'opine' },
        { kind: 'choose', blocked: '민지 님만 의견을 제외할 수 있어요.' },
        { kind: 'summarize' },
        { kind: 'join' },
        { kind: 'edit', blocked: '민지 님만 수정할 수 있어요.' },
        { kind: 'remove', blocked: '민지 님만 지울 수 있어요.' },
      ],
    ]);
  });

  it('컨펌하기 전에는 올린 사람이 고치고, 의견과 고른 자리는 그대로 두고 다시 정리해요', async () => {
    const { id } = ideas.propose({ ...PROPOSAL, place: { kind: 'feature', id: 'send' } });
    await summarized();
    ideas.addOpinion(id, { text: '친구에게만요' });
    const figma = 'https://www.figma.com/design/abc';
    expect(ideas.edit(id, { label: '인쇄', body: ' 뽑고 싶어요. ', figma })).toMatchObject({
      label: '인쇄',
      body: '뽑고 싶어요.',
      figma,
      place: { id: 'send' },
      opinions: [{ text: '친구에게만요' }],
      summarizingSince: expect.any(Number),
    });
    expect(writings[1].source).toMatchObject({ label: '인쇄', body: '뽑고 싶어요.' });
    expect(() => ideas.edit(id, { ...PROPOSAL, body: ' ' })).toThrow(BadRequestException);
    expect(() => ideas.edit(id, { ...PROPOSAL, figma: 'javascript:alert(1)' })).toThrow(NOT_FIGMA);
    await summarized();
    ideas.confirm(id);
    expect(() => ideas.edit(id, PROPOSAL)).toThrow(ConflictException);
    expect(() => ideas.remove(id)).toThrow(ConflictException);
  });

  it('고친 뒤 다시 정리하지 못하거나 그 사이 서버가 꺼지면, 고치기 전의 정리로 컨펌하지 못해요', async () => {
    const { id } = ideas.propose(PROPOSAL);
    await summarized();
    ideas.edit(id, { label: '인쇄', body: '뽑고 싶어요.' });
    const restarted = started();
    expect(restarted.list()[0]).toMatchObject({
      problem: '아이디어를 요약하지 못했어요.',
      summary: undefined,
    });
    expect(() => restarted.confirm(id)).toThrow('AI 요약이 있어야 컨펌할 수 있어요');
    writings.at(-1)!.fail(new Error('로그인해요'));
    await settled();
    expect(ideas.list()[0]).toMatchObject({ problem: '로그인해요', summarizingSince: undefined });
    expect(() => ideas.confirm(id)).toThrow('AI 요약이 있어야 컨펌할 수 있어요');
  });

  it('지우면 의견과 정리까지 사라지고, 정리하던 것이 뒤늦게 와도 버려요', async () => {
    const { id } = ideas.propose(PROPOSAL);
    ideas.addOpinion(id, { text: '친구에게만요' });
    ideas.remove(id);
    writings[0].finish(SUMMARY);
    await settled();
    expect(started().list()).toEqual([]);
    expect(database.all('SELECT * FROM idea_opinion')).toEqual([]);
    expect(database.all('SELECT * FROM idea_summary')).toEqual([]);
  });

  it('정리하지 못하면 까닭을 알리고, 다시 정리할 때까지 컨펌하지 못해요', async () => {
    const { id } = ideas.propose(PROPOSAL);
    writings[0].fail(new Error('로그인해요'));
    await settled();
    expect(ideas.list()[0]).toMatchObject({ problem: '로그인해요', summarizingSince: undefined });
    expect(() => ideas.confirm(id)).toThrow('AI 요약이 있어야 컨펌할 수 있어요');
    ideas.summarize(id);
    expect(await summarized({ proposal: 1 })).toMatchObject({
      problem: expect.stringContaining('$.proposal'),
    });
    ideas.summarize(id);
    expect(await summarized()).toMatchObject({
      problem: undefined,
      blocked: undefined,
    });
    ideas.summarize(id);
    writings.at(-1)!.fail(new Error('로그인해요'));
    await settled();
    expect(ideas.list()[0].problem).toBe('로그인해요');
    expect(ideas.confirm(id).problem).toBeUndefined();
  });

  it('다른 사람이 올린 아이디어에는 참여만 하고 컨펌하지 못해요', async () => {
    const author = team.addMember({ name: '민지', roles: [], manages: false }).id;
    repository.add({ ...PROPOSAL, id: 'a', author, createdAt: 1 });
    repository.join('a', author);
    ideas.summarize('a');
    const blocked = '민지 님만 컨펌할 수 있어요.';
    expect(await summarized()).toMatchObject({ mine: false, joined: false, blocked });
    expect(ideas.join('a')).toMatchObject({ joined: true, blocked });
    expect(() => ideas.confirm('a')).toThrow(new ForbiddenException(blocked));
    expect(ideas.leave('a').joined).toBe(false);
  });

  it('올린 사람이 팀에서 나가면 관리자가 이어받아 고치고 컨펌해요', async () => {
    const author = team.addMember({ name: '민지', roles: [], manages: false }).id;
    repository.add({ ...PROPOSAL, id: 'a', author, createdAt: 1 });
    repository.join('a', author);
    team.removeMember(author);
    ideas.edit('a', PROPOSAL);
    expect(await summarized()).toMatchObject({ author: '나간 사람', mine: true, blocked: undefined });
    expect(ideas.confirm('a').confirmedBy).toBe(team.find().members[0].name);
  });

  it('참여자가 정한 수만큼 모여야 컨펌할 수 있고, 올린 사람은 늘 참여자예요', async () => {
    const { id } = ideas.propose(PROPOSAL);
    await summarized();
    const minji = team.addMember({ name: '민지', roles: [], manages: false }).id;
    team.editIdeaQuorum({ count: 2 });
    expect(ideas.list()[0].blocked).toBe('참여자가 1명 더 있어야 컨펌할 수 있어요.');
    expect(() => ideas.confirm(id)).toThrow(ConflictException);
    repository.join(id, minji);
    expect(ideas.list()[0]).toMatchObject({ participants: [expect.any(String), '민지'], blocked: undefined });
    expect(() => ideas.leave(id)).toThrow('올린 사람은 참여를 그만둘 수 없어요.');
    expect(ideas.join(id).participants).toHaveLength(2);
    expect(ideas.confirm(id).confirmedBy).toBeDefined();
  });

  it('컨펌하면 모인 말과 정리를 담은 요청이 열리고 에이전트가 먼저 물어요. 그 뒤로는 PRD에서 이어 가요', async () => {
    const figma = 'https://www.figma.com/design/abc/App?node-id=1-2';
    const { id } = ideas.propose({ ...PROPOSAL, figma });
    ideas.addOpinion(id, { text: '친구에게만요' });
    await summarized();
    expect(requests.list()).toEqual([]);
    ideas.confirm(id);
    const request = requests.find(id);
    expect(request).toMatchObject({ label: '공유', figma, deployNow: false, ...FROM_IDEA });
    for (const told of [PROPOSAL.body, '친구에게만요', '문제: 혼자만 봐요.']) {
      expect(request.idea).toContain(told);
    }
    expect(request.idea).not.toContain(team.find().members[0].name);
    expect(asked).toEqual([id]);
    for (const late of [
      () => ideas.addOpinion(id, { text: '잠깐요' }),
      () => ideas.leave(id),
      () => ideas.confirm(id),
    ]) {
      expect(late).toThrow(ConflictException);
    }
  });

  it('컨펌한 뒤에는 PRD가 어디까지 갔는지를 상태로 알려요', async () => {
    const { id, stage, stageLabel } = ideas.propose(PROPOSAL);
    await summarized();
    expect([stage, stageLabel]).toEqual(['gathering', '논의 중']);
    expect(ideas.confirm(id)).toMatchObject({ stage: 'deciding', stageLabel: '확정 대기' });
  });

  it('단계의 차례대로 묶고 묶음 안에서는 나중에 올린 것부터 보여 줘요. 빈 묶음은 빼요', async () => {
    const { id } = ideas.propose(PROPOSAL);
    await summarized();
    ideas.confirm(id);
    for (const label of ['인쇄', '저장']) ideas.propose({ ...PROPOSAL, label });
    expect(ideas.groups().map((group) => [group.label, group.ideas.map(({ label }) => label)])).toEqual([
      ['논의 중', ['저장', '인쇄']],
      ['확정 대기', ['공유']],
    ]);
  });

  it('맵에서 고르고 적으면 어디에 대한 것인지 남기고 에이전트에게도 알려요', async () => {
    const place = { kind: 'feature', id: 'send' };
    const named = { ...place, label: '사진 › 나누기 › 보내기' };
    const { id } = ideas.propose({ ...PROPOSAL, place });
    expect(writings[0].source.place).toEqual(named);
    expect((await summarized()).place).toEqual(named);
    ideas.confirm(id);
    expect(requests.find(id).idea).toContain('맵에서 고른 기능: 사진 › 나누기 › 보내기');
    expect(ideas.propose({ ...PROPOSAL, place: { kind: 'line', id: 'photo' } }).place?.label).toBe('사진');
    for (const wrong of [
      { kind: 'product', id: 'send' },
      { kind: 'screen', id: 'send' },
    ]) {
      expect(() => ideas.propose({ ...PROPOSAL, place: wrong })).toThrow(BadRequestException);
    }
  });

  it('빠진 칸이 있거나 Figma가 아닌 주소, 없는 아이디어면 받지 않아요', () => {
    const figma = (address: string) => () => ideas.propose({ ...PROPOSAL, figma: address });
    for (const form of [undefined, { ...PROPOSAL, body: ' ' }]) {
      expect(() => ideas.propose(form)).toThrow(BadRequestException);
    }
    for (const address of ['javascript:alert(1)', 'https://figma.com.evil.example/a', '첫 화면']) {
      expect(figma(address)).toThrow(NOT_FIGMA);
    }
    expect(ideas.list()).toEqual([]);
    expect(() => ideas.addOpinion('none', { text: '네' })).toThrow(NotFoundException);
  });
});
