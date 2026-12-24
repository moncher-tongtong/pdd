import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteProductDefinitionRepository } from '../../infrastructure/sqlite/sqlite-product-definition.repository.js';
import { SqliteIdeaRepository } from '../../infrastructure/sqlite/sqlite-idea.repository.js';
import { SqliteRequestChatRepository } from '../../infrastructure/sqlite/sqlite-request-chat.repository.js';
import { FROM_IDEA, MANAGER, teamIn } from '../../../test/base.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { RequestBuildService } from '../request-build/request-build.service.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import type { TaskService } from '../task/task.service.js';
import type { TeamService } from '../team/team.service.js';
import { RequestIntakeService } from './request-intake.service.js';

const WORK = { label: '색 고치기', body: '어두운 화면에서 버튼이 안 보여요.' };

let root: string;
let requests: FeatureRequestService;
let ideas: SqliteIdeaRepository;
let chats: SqliteRequestChatRepository;
let intake: RequestIntakeService;
let team: TeamService;
/** 에이전트가 먼저 묻기 시작한 요청이에요. */
let asked: string[];
/** 답을 버리게 한 요청이에요. */
let forgotten: string[];
/** 만들던 것을 지울 수 없는 까닭이에요. */
let kept: string | undefined;
/** 사본을 지울 때 아직 목록에 남아 있던 요청이에요. */
let left: string[];
let stage: 'drafting' | 'settled';

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-intake-'));
  const database = new ProjectDatabase(join(root, 'pdd.db'));
  requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  ideas = new SqliteIdeaRepository(database);
  chats = new SqliteRequestChatRepository(database);
  [asked, forgotten, kept, left, stage] = [[], [], undefined, [], 'drafting'];
  const builds = {
    kept: () => kept,
    discard: async () => void left.push(...requests.list().map(({ id }) => id)),
  } as unknown as RequestBuildService;
  const chat = {
    ask: (id: string) => void asked.push(id),
    forget: (id: string) => void forgotten.push(id),
  } as unknown as RequestChatService;
  const tasks = { prdStage: () => stage } as unknown as TaskService;
  const definitions = new ProductDefinitionService(new SqliteProductDefinitionRepository(database));
  definitions.receive({ lines: [{ id: 'photo', label: '사진' }] });
  team = teamIn(new SharedDatabase(join(root, 'shared.db')));
  intake = new RequestIntakeService(requests, ideas, definitions, builds, chat, tasks, team);
});
afterEach(() => rmSync(root, { recursive: true }));

describe('바로 시작하는 작업', () => {
  it('아이디어를 만들지 않고 에이전트가 먼저 묻고, 시작한 사람이 참여자가 돼요', () => {
    const { id } = intake.start({ ...WORK, label: ' 색 고치기 ', figma: ' ' });
    const { createdAt: _createdAt, ...request } = requests.find(id);
    expect(request).toEqual({
      id,
      label: '색 고치기',
      idea: WORK.body,
      deployNow: false,
      direct: true,
      author: MANAGER,
      participants: [MANAGER],
    });
    expect(asked).toEqual([id]);
    expect(ideas.findAll()).toEqual([]);
  });

  it('맵에서 고르고 적으면 어디에 대한 것인지 남기고 에이전트에게도 알려요', () => {
    const { id, place } = intake.start({ ...WORK, place: { kind: 'line', id: 'photo' } });
    expect(place).toEqual({ kind: 'line', id: 'photo', label: '사진' });
    expect(requests.find(id)).toMatchObject({ place, idea: `맵에서 고른 제품군: 사진\n\n${WORK.body}` });
  });

  it('확정하기 전까지 다른 사람도 참여하거나 그만두고, 시작한 사람은 늘 참여자예요', () => {
    const { id } = intake.start(WORK);
    expect(intake.join(id).participants).toHaveLength(1);
    expect(() => intake.leave(id)).toThrow('그만둘 수 없어요');
    const open = { label: WORK.label, idea: WORK.body, ...FROM_IDEA };
    requests.open({ ...open, id: 'b', direct: true, author: 'minji', participants: ['minji'] });
    expect(intake.join('b')).toMatchObject({
      mine: false,
      joined: true,
      participants: ['나간 사람', expect.any(String)],
    });
    expect(intake.leave('b')).toMatchObject({ joined: false });
    stage = 'settled';
    expect(() => intake.join('b')).toThrow(ConflictException);
    requests.open({ ...open, id: 'c' });
    expect(() => intake.join('c')).toThrow('컨펌할 때의 참여자가');
  });

  it('무엇을 할지 적지 않았거나 Figma가 아닌 주소면 시작하지 않아요', () => {
    for (const form of [undefined, { ...WORK, body: ' ' }, { ...WORK, figma: 'https://evil.example' }])
      expect(() => intake.start(form)).toThrow(BadRequestException);
    expect(requests.list()).toEqual([]);
  });
});

describe('PRD 지우기', () => {
  it('바로 시작한 작업은 나눈 대화까지 사라지고, 사본을 지우는 동안에도 이어서 만들 수 없게 목록에 없어요', async () => {
    const { id } = intake.start(WORK);
    chats.add(id, { author: 'person', text: '네' });
    await intake.remove(id);
    expect(forgotten).toEqual([id]);
    expect(left).toEqual([]);
    expect(requests.list()).toEqual([]);
    expect(chats.messages(id)).toEqual([]);
    await expect(intake.remove(id)).rejects.toThrow(NotFoundException);
  });

  it('아이디어에서 나왔으면 컨펌하기 전으로 돌아가요', async () => {
    ideas.add({ ...WORK, id: 'a', author: MANAGER, createdAt: 1 });
    ideas.confirm('a', { member: MANAGER, createdAt: 1 });
    requests.open({ id: 'a', label: WORK.label, idea: WORK.body, ...FROM_IDEA });
    await intake.remove('a');
    expect(ideas.findAll()).toMatchObject([{ id: 'a', body: WORK.body }]);
    expect(ideas.findAll()[0].confirmation).toBeUndefined();
  });

  it('만들고 있거나 다른 사람이 시작한 것은 남겨 둬요', async () => {
    const { id } = intake.start(WORK);
    kept = '만들고 있어서 지울 수 없어요.';
    await expect(intake.remove(id)).rejects.toThrow(kept);
    kept = undefined;
    const author = team.addMember({ name: '민지', roles: [], manages: false }).id;
    requests.open({ id: 'b', label: WORK.label, idea: WORK.body, ...FROM_IDEA, author });
    await expect(intake.remove('b')).rejects.toThrow('민지 님만 PRD를 지울 수 있어요.');
    expect(requests.list()).toHaveLength(2);
    team.removeMember(author);
    await intake.remove('b');
    expect(requests.list()).toMatchObject([{ id }]);
  });
});
