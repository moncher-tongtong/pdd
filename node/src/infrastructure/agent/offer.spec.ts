import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentOffer } from '../../features/agent/interfaces/agents.interface.js';
import { claudeOffer } from '../claude/claude.agent.js';
import { codexOffer } from '../codex/codex.agent.js';

const ALL = ['low', 'medium', 'high', 'xhigh', 'max'];
const MORE = [...ALL, 'ultra'];

/** 진짜 에이전트의 답에서 계정에 딸린 것을 지우고 몇 모델만 남겼어요. */
const recorded = (command: string): string =>
  readFileSync(join(import.meta.dirname, `../../../test/recorded/${command}-models.jsonl`), 'utf8');

describe.each([
  {
    command: 'claude',
    offer: claudeOffer,
    status: 'auth status',
    signIn: 'claude를 실행해 로그인해 주세요.',
    efforts: ALL,
    models: [
      { id: 'opus', name: 'Opus 5.6', efforts: ALL },
      { id: 'haiku', name: 'Haiku 5.5', efforts: ALL },
      { id: 'claude-haiku-4-5-20251001', name: 'Haiku 4.5', efforts: [] },
      { id: 'claude-opus-4-6', name: 'Opus 4.6', efforts: ['low', 'medium', 'high', 'max'] },
    ],
  },
  {
    command: 'codex',
    offer: codexOffer,
    status: 'login status',
    signIn: 'Codex에 로그인해 주세요.',
    efforts: [...MORE, 'persistent'],
    models: [
      { id: 'gpt-6.3-astra', name: 'GPT-6.3-Astra', efforts: [...MORE, 'persistent'] },
      { id: 'gpt-6.2-astra', name: 'GPT-6.2-Astra', efforts: MORE },
    ],
  },
])('$command에서 고를 수 있는 것', ({ command, offer, status, signIn, efforts, models }) => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'pdd-offer-'));
    vi.stubEnv('PATH', `${folder}:/bin:/usr/bin`);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true });
  });
  const answer = (statusCode: number, lines: string): Promise<AgentOffer> => {
    writeFileSync(join(folder, 'lines'), lines);
    const script = `#!/bin/sh\n[ "$*" = "${status}" ] && exit ${statusCode}\ncat "${folder}/lines"\ncat > /dev/null\n`;
    writeFileSync(join(folder, command), script, { mode: 0o755 });
    return offer();
  };

  it('로그인한 계정으로 고를 수 있는 모델과 모델마다 고를 수 있는 깊이를 알려요', async () => {
    expect(await answer(0, recorded(command))).toEqual({ efforts, models });
  });

  it('로그인하지 않았으면 모델을 묻지 않고 로그인하라고 알려요', async () => {
    const { blocked, ...rest } = await answer(1, recorded(command));
    expect(blocked).toContain(signIn);
    expect(rest).toEqual({ efforts: [], models: [] });
  });

  it('모델을 알려 주지 않는 옛 버전이어도 기본 모델로는 쓰게 해요', async () => {
    for (const lines of ['', 'unknown option\n'])
      expect(await answer(0, lines)).toEqual({ efforts: [], models: [] });
  });
});
