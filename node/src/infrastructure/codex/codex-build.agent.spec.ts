import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fakeCodex, recorded } from '../../../test/fake-codex.js';
import type { FakeCodex } from '../../../test/fake-codex.js';
import type { BuildStep } from '../../features/request-build/entities/request-build.entity.js';
import type { BuildTurn } from '../../features/request-build/interfaces/build-agent.interface.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { CodexBuildAgent } from './codex-build.agent.js';

const PRD = { can: '한 잔을 취소할 수 있어요.' } as Prd;

const line = (event: object): string => `${JSON.stringify(event)}\n`;

describe('Codex가 만드는 앱', () => {
  /** `folder`가 요청의 사본이에요. */
  let codex: FakeCodex;
  let app: string;
  let steps: Omit<BuildStep, 'at'>[];
  beforeEach(() => {
    codex = fakeCodex();
    execFileSync('git', ['init', codex.folder]);
    app = join(codex.folder, 'app');
    mkdirSync(app);
    writeFileSync(join(app, 'locked'), '{"LOCKED":"Project.swift"}');
    writeFileSync(join(codex.folder, 'mise'), '#!/bin/sh\ncat locked\n', { mode: 0o755 });
    codex.say(recorded('build'));
    steps = [];
  });
  afterEach(() => codex.remove());

  const build = (
    rework?: BuildTurn['rework'],
    { signal } = new AbortController(),
  ): Promise<{ outcome: unknown; session: string }> =>
    new CodexBuildAgent(app, dirname(codex.folder), { guides: [] }).build(
      { request: basename(codex.folder), prd: PRD, policies: [], serverPlan: '', rework },
      {},
      (step) => steps.push(step),
      signal,
    );

  it('한 말과 돌린 명령, 고친 파일을 차례대로 알리고, 규격에 맞춘 마지막 말은 답으로만 돌려줘요', async () => {
    const built = await build();
    expect(built).toEqual({
      outcome: {
        covered: [{ rule: 'undo-one', tests: ['WaterTests/취소하면 한 잔이 줄어요'] }],
        counted: [],
      },
      session: 'thread-1',
    });
    expect(steps.slice(0, 4)).toEqual([
      { kind: 'say', text: 'PRD와 작업 상태를 확인하고, 변경 범위에 맞는 스킬을 읽을게요.' },
      { kind: 'run', text: 'cat product/prd/a.json; git status --short; ls; git grep -l "^<<<<<<<"' },
      { kind: 'failed', text: '{"line": {"id": "water", "label": "물", "' },
      expect.objectContaining({ kind: 'say' }),
    ]);
    expect(steps.slice(-4)).toEqual([
      { kind: 'edit', text: 'Sources/Water.swift' },
      { kind: 'edit', text: 'Tests/WaterTests.swift' },
      { kind: 'edit', text: 'product/map.json' },
      {
        kind: 'run',
        text: `git diff --check; git diff --stat; python3 -c 'import json; print(json.load(open("product/map.json"))["rules"])'`,
      },
    ]);
  });

  it('사본만 고치고 스킬과 앱 저장소의 기록만 더 읽을 수 있게 하고, 막은 것과 스킬이 있는 자리를 알려요', async () => {
    await build();
    expect(codex.received('args')).toContain('approval_policy="never"');
    expect(codex.received('args')).toContain('-c default_permissions="pdd"');
    for (const reach of [
      '":project_roots"="write"',
      '/skills"="read"',
      `${join(codex.folder, '.git')}"="read"`,
    ])
      expect(codex.received('args')).toContain(reach);
    expect(codex.received('args')).not.toMatch(/resume|model/);
    for (const told of [
      '한 잔을 취소할 수 있어요.',
      '`mise.toml`',
      '`Project.swift`',
      'skills/<이름>/SKILL.md',
    ])
      expect(codex.received('stdin')).toContain(told);
  });

  it('걸린 것을 고칠 때는 하던 자리에서 이어 가고, 샌드박스도 다시 정해 줘요', async () => {
    await build({ session: 'before', problem: '테스트가 실패했어요' });
    expect(codex.received('args')).toMatch(/-c default_permissions="pdd" .* resume before -$/m);
    expect(codex.received('stdin')).toContain('테스트가 실패했어요');
  });

  it('다시 해 본다는 오류는 끝난 것으로 보지 않아요', async () => {
    codex.say(line({ type: 'error', message: 'Reconnecting... 1/5' }) + recorded('build'));
    expect((await build()).session).toBe('thread-1');
  });

  it('마치지 못하면 Codex가 말한 까닭으로 실패해요', async () => {
    const [started] = recorded('build').split('\n');
    codex.say(`${started}\n${line({ type: 'turn.failed', error: { message: '한도를 다 썼어요' } })}`);
    await expect(build()).rejects.toThrow('Codex가 답을 마치지 못했어요.\n한도를 다 썼어요');
    codex.say('', 'no rollout found for thread id');
    await expect(build()).rejects.toThrow('no rollout found');
  });

  it('멈추라고 하면 답을 기다리지 않고 꺼요', async () => {
    codex.say(recorded('build').split('\n').slice(0, 5).join('\n').concat('\n'));
    const codexThatHangs = `#!/bin/sh\ncat "${codex.folder}/lines"\nexec sleep 30\n`;
    writeFileSync(join(codex.folder, 'codex'), codexThatHangs);
    const abort = new AbortController();
    const built = build(undefined, abort);
    await vi.waitFor(() => expect(steps).not.toEqual([]), { timeout: 20_000 });
    abort.abort();
    await expect(built).rejects.toThrow('Codex가 답을 마치지 못했어요.');
  });
});
