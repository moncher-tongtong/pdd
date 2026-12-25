import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { BuildStep } from '../../features/request-build/entities/request-build.entity.js';
import type { BuildTurn } from '../../features/request-build/interfaces/build-agent.interface.js';
import type { Prd } from '../../features/request-prd/entities/request-prd.entity.js';
import { ClaudeBuildAgent } from './claude-build.agent.js';

const RESULT = { type: 'result', is_error: false, session_id: 's', structured_output: { counted: [] } };

describe('Claude가 만드는 앱', () => {
  const { signal } = new AbortController();
  let home: string;
  /** 요청의 사본이에요. */
  let folder: string;
  let agent: ClaudeBuildAgent;
  const install = (events: object[]): void => {
    const said = events.map((event) => JSON.stringify(event)).join('\n');
    const script = `#!/bin/sh\necho "$@" > args\ncat > stdin\ncat <<'E'\n${said}\nE\n`;
    writeFileSync(join(home, 'claude'), script, { mode: 0o755 });
  };
  const turn = (rest: Partial<BuildTurn> = {}): BuildTurn => ({
    request: 'a',
    prd: { can: '사진을 보낼 수 있어요.' } as Prd,
    policies: [],
    serverPlan: '서버 구성을 적어요.',
    ...rest,
  });
  const received = (name: string): string => readFileSync(join(folder, name), 'utf8');

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'pdd-build-'));
    folder = join(home, 'builds/a');
    mkdirSync(folder, { recursive: true });
    const app = join(home, 'app');
    mkdirSync(app);
    writeFileSync(join(app, 'locked'), '{"LOCKED":"Project.swift"}');
    writeFileSync(join(home, 'mise'), '#!/bin/sh\ncat locked\n', { mode: 0o755 });
    install([RESULT]);
    vi.stubEnv('PATH', `${home}${delimiter}${process.env.PATH}`);
    agent = new ClaudeBuildAgent(app, join(home, 'builds'), {
      model: 'opus',
      guides: ['테스트를 먼저 써요.'],
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(home, { recursive: true });
  });

  it('PRD를 알려 주고, 앱의 설정과 플러그인만 쓰게 해요', async () => {
    const built = await agent.build(turn(), { type: 'object' }, () => {}, signal);
    expect(built).toEqual({ outcome: { counted: [] }, session: 's' });
    expect(received('stdin')).toContain('사진을 보낼 수 있어요.');
    expect(received('args')).toContain('--setting-sources project');
    expect(received('args')).not.toContain('--resume');
  });

  it('검사와 사람이 정한 것은 고치지 못하고, 앱을 내보내지도 못하게 해요', async () => {
    await agent.build(turn(), {}, () => {}, signal);
    const [, denied] = /--disallowedTools (.*) --json-schema/.exec(received('args'))!;
    for (const rule of [
      'Edit(mise.toml)',
      'Edit(product/prd/**)',
      'Edit(Project.swift)',
      'Bash(mise run deploy *)',
    ])
      expect(denied).toContain(rule);
  });

  it('고른 모델로 만들고, 고칠 때도 항상 지킬 것을 알려요', async () => {
    for (const rework of [undefined, { session: 'before', problem: '실패했어요' }]) {
      await agent.build(turn({ rework }), {}, () => {}, signal);
      expect(received('args')).toContain('--model opus');
      expect(received('stdin')).toMatch(/테스트를 먼저 써요\.$/);
    }
  });

  it('검사에 걸리면 하던 자리에서 걸린 것을 고치게 해요', async () => {
    const rework = { session: 'before', problem: '테스트가 실패했어요' };
    await agent.build(turn({ rework }), {}, () => {}, signal);
    expect(received('args')).toContain('--resume before');
    expect(received('stdin')).toContain('테스트가 실패했어요');
  });

  it('막혔을 때 맡은 역할에게 물을 수 있게 넘길 결정을 알려요', async () => {
    const policies = [{ id: 'business', label: '비즈니스', when: '돈을 받는 것', needs: [] }];
    await agent.build(turn({ policies }), {}, () => {}, signal);
    expect(received('stdin')).toContain('`Server/`를 고쳤으면 서버 구성을 적어요.');
    expect(received('stdin')).toContain(
      '비즈니스에 들어가는 질문(돈을 받는 것)이면 `topic`에 `business`를 적어요.',
    );
  });

  it('말과 쓴 도구, 막힌 까닭을 한 차례대로 알려요', async () => {
    const path = join(folder, 'App/Home.swift');
    const use = (name: string, input: object): object => ({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', name, input }] },
    });
    const returned = (content: unknown, is_error: boolean): object => ({
      type: 'user',
      message: { content: [{ type: 'tool_result', is_error, content }] },
    });
    install([
      { type: 'assistant', message: { content: [{ type: 'thinking' }, { type: 'text', text: '볼게요.' }] } },
      use('Skill', { skill: 'pdd-swift:add-feature' }),
      { type: 'user', message: { content: [{ type: 'text', text: '스킬의 본문' }] } },
      use('Read', { file_path: path }),
      returned('파일의 내용', false),
      use('Edit', { file_path: path, old_string: 'a', new_string: 'b\nc' }),
      use('Bash', { command: 'mise run check' }),
      returned([{ type: 'text', text: '테스트가 실패했어요' }], true),
      use('StructuredOutput', { counted: [] }),
      RESULT,
    ]);
    const steps: Omit<BuildStep, 'at'>[] = [];
    await agent.build(turn(), {}, (step) => steps.push(step), signal);
    expect(steps).toEqual([
      { kind: 'say', text: '볼게요.' },
      { kind: 'skill', text: 'pdd-swift:add-feature' },
      { kind: 'read', text: 'App/Home.swift' },
      { kind: 'edit', text: 'App/Home.swift', detail: '- a\n+ b\n+ c' },
      { kind: 'run', text: 'mise run check' },
      { kind: 'failed', text: '테스트가 실패했어요' },
    ]);
  });
});
