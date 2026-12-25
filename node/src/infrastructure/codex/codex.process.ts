import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { guided } from '../agent/guide.prompt.js';
import { spawnGroup } from '../process/group.process.js';
import { readLines } from '../process/lines.process.js';
import { strict, withoutNulls } from './codex-schema.js';
import { codexCommand, MISSING, OWN_TOOLS_ONLY, UNFINISHED } from './codex.command.js';

/** 받은 글만 읽고 답하게 해요. 이어 갈 일이 없어서 나눈 말도 남기지 않아요. */
export const WRITING = ['-s', 'read-only', '--ephemeral', '--disable', 'shell_tool'];

interface Message {
  type: 'agent_message';
  text: string;
}

/** 에이전트가 한 말과 일이에요. */
export type CodexItem =
  | Message
  | {
      type: 'command_execution';
      command: string;
      aggregated_output: string;
      exit_code: number | null;
      status: 'in_progress' | 'completed' | 'failed' | 'declined';
    }
  | { type: 'file_change'; changes: { path: string }[]; status: 'in_progress' | 'completed' | 'failed' };

/** 할 일 목록처럼 쓰지 않는 것도 와요. */
const USED = ['agent_message', 'command_execution', 'file_change'];

/** `codex exec --json`이 한 줄에 하나씩 내놓는 것 가운데 쓰는 것이에요. */
type CodexEvent =
  | { type: 'thread.started'; thread_id: string }
  | { type: 'item.started' | 'item.completed'; item: CodexItem }
  | { type: 'turn.completed' }
  | { type: 'turn.failed'; error: { message: string } }
  | { type: 'error'; message: string };

/** `codex exec`은 설정을 하나씩 TOML로 받아요. 없는 것은 Codex의 기본값이에요. */
export const settings = (config: object): string[] =>
  Object.entries(config)
    .filter(([, value]) => value !== undefined)
    .flatMap(([key, value]) => ['-c', `${key}=${toml(value)}`]);

function toml(value: string | object): string {
  if (typeof value === 'string') return JSON.stringify(value);
  const pairs = Object.entries(value) as [string, string | object][];
  return `{${pairs.map(([key, inner]) => `${JSON.stringify(key)}=${toml(inner)}`).join(',')}}`;
}

interface Order {
  folder: string;
  prompt: string;
  schema: object;
  options: AgentOptions;
  /** 이어 갈 때도 처음과 똑같이 줘야 해요. 빠뜨리면 이 컴퓨터의 기본 샌드박스에서 돌아요. */
  args: string[];
  session?: string;
}

/** 이 컴퓨터에 깔린 Codex에게 시키고 `schema`에 맞춘 답을 받아요. 로그인만 빌리고 개인 설정은 읽지 않아요. */
export async function runCodex(
  { folder, prompt, schema, options, args, session }: Order,
  signal: AbortSignal,
  onItem: (item: CodexItem) => void = () => {},
): Promise<{ answer: unknown; session: string }> {
  const heard: { session: string; done: boolean; problem?: string; message?: Message } = {
    session: '',
    done: false,
  };
  const hear = (said: CodexEvent): void => {
    switch (said.type) {
      case 'thread.started':
        heard.session = said.thread_id;
        break;
      case 'item.started':
      case 'item.completed':
        if (!USED.includes(said.item.type)) break;
        // 마지막 말은 규격에 맞춘 답이라서, 말은 다음 일이 이어질 때만 알려요.
        if (heard.message) onItem(heard.message);
        heard.message = undefined;
        if (said.item.type === 'agent_message') heard.message = said.item;
        else onItem(said.item);
        break;
      case 'turn.completed':
        heard.done = true;
        break;
      case 'turn.failed':
        heard.problem = said.error.message;
        break;
      // 다시 해 보는 동안에도 와서, 끝내 마치지 못했을 때만 까닭으로 써요.
      case 'error':
        heard.problem = said.message;
    }
  };

  const kept = mkdtempSync(join(tmpdir(), 'pdd-codex-'));
  try {
    const shape = join(kept, 'schema.json');
    writeFileSync(shape, JSON.stringify(strict(schema)));
    const all = [
      'exec',
      '--json',
      '--ignore-user-config',
      '--skip-git-repo-check',
      '-c',
      'approval_policy="never"',
      ...OWN_TOOLS_ONLY,
      ...settings({ model: options.model, model_reasoning_effort: options.effort }),
      ...args,
      '--output-schema',
      shape,
      ...(session ? ['resume', session] : []),
      '-',
    ];
    const child = spawnGroup(codexCommand(), all, folder, signal);
    const closed = readLines(child, MISSING, hear);
    child.stdin.end(guided(prompt, options.guides));
    const complaint = await closed;
    if (!heard.done || !heard.message) throw new Error(`${UNFINISHED}\n${heard.problem ?? complaint}`.trim());
    return { answer: withoutNulls(JSON.parse(heard.message.text)), session: heard.session };
  } finally {
    rmSync(kept, { recursive: true });
  }
}
