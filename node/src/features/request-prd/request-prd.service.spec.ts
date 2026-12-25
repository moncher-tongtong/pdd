import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SharedDatabase } from '../../infrastructure/sqlite/shared-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { SqliteProductDefinitionRepository } from '../../infrastructure/sqlite/sqlite-product-definition.repository.js';
import { SqliteRequestChatRepository } from '../../infrastructure/sqlite/sqlite-request-chat.repository.js';
import { SqliteRequestPrdRepository } from '../../infrastructure/sqlite/sqlite-request-prd.repository.js';
import { choosing, FROM_IDEA, teamIn } from '../../../test/base.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import type { Prd, PrdVersion } from './entities/request-prd.entity.js';
import { PrdWriter } from './interfaces/prd-writer.interface.js';
import type { PrdSource } from './interfaces/prd-writer.interface.js';
import { RequestPrdService } from './request-prd.service.js';

const LINE = { id: 'photo', label: '사진', goal: '사진을 남기고 싶어요.' };
const PRODUCT = { id: 'share', label: '공유', problem: '찍은 사진을 혼자만 봐요.' };
const RULE = { id: 'keep-original', text: '원본은 그대로 둬요.', targets: ['share'] };
const EMPTY: Prd = { rules: [], screens: [], excluded: [], events: [], decided: [], asks: [], open: [] };
const SETTLED: Prd = {
  ...EMPTY,
  line: LINE,
  product: PRODUCT,
  can: '사용자가 친구에게 사진을 보낼 수 있어요.',
  hypothesis: '그래서 사용자가 친구를 데려올 거예요.',
  rules: [{ id: 'one-friend', text: '한 번에 한 명에게 보내요.', check: 'test' }],
  events: ['친구에게 보내기'],
};
const { asks: _asks, ...WRITTEN } = SETTLED;
/** `SETTLED`를 화면에 보인 것이에요. */
const SHOWN = { ...WRITTEN, place: { kind: 'product', id: 'share', label: '사진 › 공유' }, answered: [] };

const ASK = {
  id: 'price',
  topic: 'business',
  question: '돈을 받나요?',
  why: '값을 정하면 되돌리기 어려워요.',
  suggestion: '무료로 시작해요.',
};

/** 테스트가 정한 때에 적어요. 부를 때마다 하나씩 쌓여요. */
class FakeWriter extends PrdWriter {
  readonly calls: { source: PrdSource; finish: (value: unknown) => void; fail: (reason: string) => void }[] =
    [];

  write(source: PrdSource): Promise<unknown> {
    return new Promise((resolve, reject) => {
      this.calls.push({ source, finish: resolve, fail: (reason) => reject(new Error(reason)) });
    });
  }
}

let root: string;
let writer: FakeWriter;
let prds: RequestPrdService;
/** 같은 파일로 서버를 새로 켠 것이에요. */
let started: () => RequestPrdService;
let requests: FeatureRequestService;
let database: ProjectDatabase;
let id: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-prd-'));
  writer = new FakeWriter();
  database = new ProjectDatabase(join(root, 'pdd.db'));
  requests = new FeatureRequestService(new SqliteFeatureRequestRepository(database));
  const definitions = new ProductDefinitionService(new SqliteProductDefinitionRepository(database));
  definitions.receive({ lines: [LINE], products: [{ ...PRODUCT, line: 'photo' }], rules: [RULE] });
  const chats = new SqliteRequestChatRepository(database);
  started = () =>
    new RequestPrdService(
      requests,
      definitions,
      teamIn(new SharedDatabase(join(root, 'shared.db'))),
      chats,
      new SqliteRequestPrdRepository(database),
      choosing(() => ({ agent: 'claude', prd: writer })),
    );
  prds = started();
  id = requests.open({ id: 'a', label: '공유', idea: '보내고 싶어요.', ...FROM_IDEA }).id;
  chats.add(id, { author: 'person', text: '친구에게요' });
});
afterEach(() => rmSync(root, { recursive: true }));

const written = async (value: unknown): Promise<void> => {
  prds.rewrite(id);
  writer.calls.at(-1)!.finish(value);
  await vi.waitFor(() => expect(prds.find(id).state).not.toBe('writing'));
};

describe('요청의 PRD', () => {
  it('대화와 맵의 제품과 규칙, 지난 PRD를 보고 적어요', async () => {
    expect(prds.find(id)).toMatchObject({ state: 'new', prd: undefined, left: [] });
    expect(prds.rewrite(id)).toMatchObject({ state: 'writing', writingSince: expect.any(Number) });
    writer.calls[0].finish(SETTLED);
    await vi.waitFor(() => expect(prds.find(id)).toMatchObject({ state: 'settled', prd: SHOWN, left: [] }));
    prds.rewrite(id);
    expect(writer.calls[1].source).toMatchObject({
      messages: [{ author: 'person', text: '친구에게요' }],
      lines: [LINE],
      products: [{ id: 'share' }],
      rules: [{ id: RULE.id, text: RULE.text }],
      prd: SETTLED,
    });
    expect(prds.find(id)).toMatchObject({ state: 'writing', prd: SHOWN });
  });

  it('에이전트가 적은 글도 앞뒤 빈칸을 떼어 둬요', async () => {
    await written({ ...SETTLED, events: ['친구에게 보내기 '] });
    expect(prds.latest(id)!.events).toEqual(['친구에게 보내기']);
  });

  it('들어갈 제품의 이름을 제품군부터 이어 적어요', async () => {
    await written(EMPTY);
    expect(prds.find(id).prd!.place).toBeUndefined();
    await written({ ...EMPTY, product: PRODUCT });
    expect(prds.find(id).prd!.place).toEqual({ kind: 'product', id: 'share', label: '공유' });
    await written(SETTLED);
    expect(prds.find(id).prd!.place!.label).toBe('사진 › 공유');
  });

  it('화면에는 넘긴 물음 가운데 답한 것만 모아서 보여 주고, 에이전트에게는 적은 그대로 줘요', async () => {
    await written({ ...SETTLED, asks: [ASK, { ...ASK, id: 'refund', question: '환불하나요?' }] });
    expect(prds.find(id).prd!.answered).toEqual([]);
    prds.settle(id, 'price', '무료로 시작해요.');
    expect(prds.find(id).prd!.answered).toEqual([{ question: '돈을 받나요?', answer: '무료로 시작해요.' }]);
    expect(prds.find(id).prd).not.toHaveProperty('asks');
    expect(prds.latest(id)).toMatchObject({ asks: [{ id: 'price' }, { id: 'refund' }] });
    expect(prds.latest(id)).not.toHaveProperty('answered');
  });

  it('화면으로 확인하기로 한 규칙만 맵에 알려요', async () => {
    expect(prds.screenRules()).toEqual([]);
    const seen = { id: 'near-photo', text: '버튼이 사진 옆에 보여요.', check: 'screen' };
    await written({ ...SETTLED, rules: [...SETTLED.rules, seen] });
    expect(prds.screenRules()).toEqual(['near-photo']);
  });

  it('꼭 있어야 하는 칸이 비었거나 물음이 남아 있으면 만들 수 없어요', async () => {
    await written({ ...EMPTY, open: ['누구에게 보내나요?'] });
    expect(prds.find(id)).toMatchObject({
      state: 'open',
      left: [
        '어느 제품에 들어가는지',
        '무엇을 할 수 있게 되는지',
        '구현하면 무엇이 달라질지',
        '꼭 지켜야 하는 규칙',
        '가설이 맞는지 보려고 측정할 행동',
        '누구에게 보내나요?',
      ],
    });
  });

  it('셀 행동이 없으면 그 까닭을 정해야 만들 수 있어요', async () => {
    await written({ ...SETTLED, events: [] });
    expect(prds.find(id)).toMatchObject({ state: 'open', left: ['가설이 맞는지 보려고 측정할 행동'] });
    await written({ ...SETTLED, events: [], uncounted: '사용자가 겪는 것은 그대로예요.' });
    expect(prds.find(id)).toMatchObject({ state: 'settled', left: [] });
  });

  it('규격에 맞지 않으면 받지 않고 앞의 것을 남겨요', async () => {
    await written(SETTLED);
    await written({ ...SETTLED, rules: [{ id: 'a', text: '보내요.' }] });
    expect(prds.find(id)).toMatchObject({ state: 'stopped', prd: SHOWN });
    expect(prds.find(id).problem).toContain('$.rules[0].check: 꼭 적어야 해요');
    await written({ ...SETTLED, rules: [SETTLED.rules[0], SETTLED.rules[0]] });
    expect(prds.find(id).problem).toContain('one-friend');
  });

  it('역할에게 넘긴 물음은 답을 받기 전까지 남고, 에이전트가 고치거나 빼지 못해요', async () => {
    const heard: PrdVersion[] = [];
    prds.written.subscribe((version) => heard.push(version));
    await written({ ...SETTLED, asks: [ASK] });
    expect(prds.find(id)).toMatchObject({ state: 'open', left: [], waiting: ['돈을 받나요?'] });
    expect(heard).toMatchObject([{ settled: false, asks: [ASK] }]);
    await written({ ...SETTLED, asks: [{ ...ASK, question: '무료인가요?' }] });
    await written(SETTLED);
    expect(prds.latest(id)?.asks).toEqual([ASK]);
    prds.settle(id, 'price', '무료로 시작해요.');
    await written(SETTLED);
    expect(prds.find(id)).toMatchObject({ state: 'settled', left: [], waiting: [] });
    expect(prds.latest(id)?.asks).toEqual([{ ...ASK, answer: '무료로 시작해요.' }]);
  });

  it('역할이 돌려보낸 물음과 맡을 역할이 없는 물음은 대화에서 정해요', async () => {
    await written({
      ...SETTLED,
      asks: [ASK, { ...ASK, id: 'font', topic: 'design', question: '글꼴은요?' }],
    });
    expect(prds.latest(id)).toMatchObject({ asks: [ASK], open: ['글꼴은요?'] });
    prds.settle(id, 'price');
    expect(prds.latest(id)).toMatchObject({ asks: [], open: ['글꼴은요?', '돈을 받나요?'] });
  });

  it('사람이 바로 고치면 비운 칸은 지우고, 새 규칙에는 id를 지어요', async () => {
    const heard: PrdVersion[] = [];
    await written({ ...SETTLED, asks: [ASK] });
    prds.written.subscribe((version) => heard.push(version));
    const { version } = prds.find(id);
    const { can: _can, line: _line, product: _product, ...form } = WRITTEN;
    const rules = [
      { ...SETTLED.rules[0], text: ' 두 명까지 보내요. ' },
      { id: '', text: '하루에 한 번만 보내요.', check: 'test' },
    ];
    const edited = prds.edit(id, { ...form, can: ' ', rules, excluded: ['영상', ' ', ''], version });
    expect(prds.latest(id)).toEqual({
      ...SETTLED,
      can: undefined,
      excluded: ['영상'],
      rules: [
        { id: 'one-friend', text: '두 명까지 보내요.', check: 'test' },
        { id: expect.stringMatching(/^rule-[0-9a-f]{8}$/), text: '하루에 한 번만 보내요.', check: 'test' },
      ],
      asks: [ASK],
    });
    expect(heard).toEqual([{ requestId: id, version: edited.version, settled: false, asks: [ASK] }]);
    expect(edited.version).not.toBe(version);
    expect(() => prds.edit(id, { ...form, version })).toThrow('수정하는 사이에 PRD가 바뀌었어요.');
    expect(() => prds.edit(id, { ...form, rules: [{ check: 'test' }], version: edited.version })).toThrow(
      BadRequestException,
    );
  });

  it('참여자가 아니거나 에이전트가 옮겨 적는 동안에는 고치지 못해요', async () => {
    await written(SETTLED);
    expect(prds.find(id).locked).toBeUndefined();
    prds.rewrite(id);
    expect(prds.find(id).locked).toContain('마치면 수정할 수 있어요.');
    expect(() => prds.edit(id, {})).toThrow(ConflictException);
    writer.calls.at(-1)!.finish(SETTLED);
    await vi.waitFor(() => expect(prds.find(id).locked).toBeUndefined());
    const { id: other } = teamIn(new SharedDatabase(join(root, 'shared.db'))).addMember({
      name: '민지',
      roles: [],
      manages: false,
    });
    database.run('UPDATE feature_request SET participants = ?', JSON.stringify([other]));
    expect(() => prds.edit(id, {})).toThrow('참여자만 수정할 수 있어요.');
  });

  it('적는 동안 이야기가 더 오가면 나중 대화로 적은 것만 남겨요', async () => {
    prds.rewrite(id);
    prds.rewrite(id);
    writer.calls[1].finish(SETTLED);
    await vi.waitFor(() => expect(prds.find(id).state).toBe('settled'));
    writer.calls[0].finish(EMPTY);
    await Promise.resolve();
    expect(prds.find(id)).toMatchObject({ state: 'settled', prd: SHOWN });
  });

  it('적지 못하면 까닭을 남기고, 서버를 다시 켜도 다시 적을 때까지 멈춘 것으로 둬요', async () => {
    prds.rewrite(id);
    writer.calls[0].fail('로그인해요');
    await vi.waitFor(() => expect(prds.find(id)).toMatchObject({ state: 'stopped', problem: '로그인해요' }));
    expect(prds.stoppedAt(id)).toBeCloseTo(Date.now() / 1000, -1);
    const restarted = started();
    expect(restarted.find(id)).toMatchObject({
      state: 'stopped',
      problem: '대화를 PRD에 모두 반영하지 못했어요.',
    });
    expect(restarted.stoppedAt(id)).toBeUndefined();
    await written(SETTLED);
    expect(prds.find(id).state).toBe('settled');
    expect(prds.stoppedAt(id)).toBeUndefined();
  });

  it('적는 동안 서버가 꺼지면 멈춘 것으로 두고, 다시 적으면 풀려요', async () => {
    await written(SETTLED);
    prds = started();
    expect(prds.find(id)).toMatchObject({ state: 'settled' });
    prds.rewrite(id);
    prds = started();
    const problem = '대화를 PRD에 모두 반영하지 못했어요.';
    expect(prds.find(id)).toMatchObject({ state: 'stopped', problem, prd: SHOWN, locked: undefined });
    await written(SETTLED);
    prds = started();
    expect(prds.find(id).state).toBe('settled');
  });

  it('없는 요청이나 나눈 이야기가 없는 요청은 적지 않아요', () => {
    expect(() => prds.rewrite('none')).toThrow(NotFoundException);
    const silent = requests.open({ id: 'b', label: '인쇄', idea: '뽑고 싶어요.', ...FROM_IDEA });
    expect(() => prds.rewrite(silent.id)).toThrow(BadRequestException);
  });
});
