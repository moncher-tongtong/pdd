import { FOUND, QUIET_SCANNER } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteCodeStructureRepository } from '../../infrastructure/sqlite/sqlite-code-structure.repository.js';
import { CodeStructureService } from './code-structure.service.js';
import { RESCAN_MILLISECONDS } from './constants/code-structure.constant.js';
import type { CodeStructure } from './entities/code-structure.entity.js';

const service = (): CodeStructureService =>
  new CodeStructureService(new SqliteCodeStructureRepository(new ProjectDatabase(':memory:')), QUIET_SCANNER);

it('스캐너가 멈추면 까닭을 알리고 다시 띄워서, 구조를 받으면 까닭을 지워요', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  const stops: ((reason: string) => void)[] = [];
  const structures = new CodeStructureService(
    new SqliteCodeStructureRepository(new ProjectDatabase(':memory:')),
    {
      watch: () => new Promise((resolve) => stops.push(resolve)),
    },
  );
  void structures.scan('http://127.0.0.1:1');
  stops[0]('codemap이 없어요');
  await vi.waitFor(() => expect(structures.problem).toContain('codemap이 없어요'));
  await vi.advanceTimersByTimeAsync(RESCAN_MILLISECONDS);
  expect(stops).toHaveLength(2);
  structures.receive(FOUND);
  expect(structures.problem).toBeUndefined();
  structures.onModuleDestroy();
  vi.useRealTimers();
});

describe('스캐너가 보낸 구조', () => {
  const broken = (change: (structure: CodeStructure) => void): string[] => {
    const structure = structuredClone(FOUND);
    change(structure);
    return service().receive(structure);
  };

  it('약속한 모양이면 받아요', () => {
    expect(service().receive(FOUND)).toEqual([]);
    expect(broken((s) => (s.results = { ranAt: 0, outcomes: { 'A/one': 'passed' } }))).toEqual([]);
  });

  it('모르는 종류의 노드는 받지 않아요', () => {
    expect(broken((s) => Object.assign(s.nodes[1], { kind: 'page' }))[0]).toContain('$.nodes[1].kind');
  });

  it('연결의 양 끝은 nodes에 있어야 해요', () => {
    expect(broken((s) => (s.links[0].to = 'CartView'))).toEqual([
      '$.links[0]: nodes에 없는 anchor예요 (CartView)',
    ]);
  });

  it('parent는 앞에 나온 노드여야 해요', () => {
    expect(broken((s) => s.nodes.reverse())).toContain(
      '$.nodes[1] (HomeView>ErrorView): parent는 앞에 나온 노드여야 해요 (HomeView)',
    );
  });

  it('같은 anchor는 한 번만 보내요', () => {
    expect(broken((s) => s.nodes.push({ ...s.nodes[0] }))).toEqual([
      '$.nodes[5] (ShopApp): 같은 anchor가 앞에 있어요',
    ]);
  });

  it('테스트 결과는 passed, failed, skipped 가운데 하나예요', () => {
    expect(broken((s) => (s.results = { ranAt: 0, outcomes: { 'A/one': 'ok' } }))).toEqual([
      '$.results.outcomes.A/one: passed, failed, skipped 가운데 하나여야 해요',
    ]);
  });

  it('쓴 곳의 줄은 1 이상의 정수예요', () => {
    const structure = {
      ...structuredClone(FOUND),
      flags: [{ name: 'a', key: 'a', uses: [{ file: 'A.swift', line: 0 }] }],
    };
    expect(service().receive(structure)).toEqual(['$.flags[0].uses[0].line: 1 이상의 정수여야 해요']);
  });
});
