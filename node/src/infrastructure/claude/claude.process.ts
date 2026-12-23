import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { spawnGroup } from '../process/group.process.js';

const TIMEOUT_MS = 10 * 60_000;

export type StreamEvent = { type: string; delta?: { type: string; text?: string } };

interface ClaudeResult {
  type: 'result';
  is_error: boolean;
  result?: string;
  structured_output?: unknown;
  session_id: string;
}

/** 말이나 도구, 도구가 돌려준 것이에요. 도구는 이름에 따라 `input`이 달라요. */
export type ClaudeBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; name: string; input: Record<string, string> }
  | { type: 'tool_result'; is_error?: boolean; content: string | { type: string; text?: string }[] }
  | { type: 'thinking' };

/** `--output-format stream-json`이 한 줄에 하나씩 내놓는 것 가운데 쓰는 것이에요. */
export type ClaudeEvent =
  | { type: 'stream_event'; event: StreamEvent }
  | { type: 'assistant' | 'user'; message: { content: string | ClaudeBlock[] } }
  | ClaudeResult
  | { type: 'system' };

/**
 * https://code.claude.com/docs/en/headless 의 스트리밍 방식대로 이 컴퓨터에 깔린 Claude Code를 돌려요.
 *
 * 앱의 설정과 훅은 읽지 않아요. `options`로 준 도구만 쓸 수 있어요.
 */
export function runClaude(
  app: string,
  options: string[],
  prompt: string,
  onStream: (event: StreamEvent) => void = () => {},
  signal?: AbortSignal,
): Promise<ClaudeResult> {
  const ended = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(TIMEOUT_MS)]);
  const child = spawnGroup('claude', [...COMMON, ...READ_ONLY, ...options], app, ended);
  return talkTo(child, prompt, (said) => {
    if (said.type === 'stream_event') onStream(said.event);
  });
}

/** 띄운 Claude Code에 말하고 마칠 때까지 기다려요. */
export async function talkTo(
  child: ChildProcessWithoutNullStreams,
  prompt: string,
  onEvent: (said: ClaudeEvent) => void,
): Promise<ClaudeResult> {
  try {
    await once(child, 'spawn');
  } catch {
    throw new Error('Claude Code를 켜지 못했어요. `claude` 명령이 깔려 있는지 봐요.');
  }
  const closed = once(child, 'close');
  let complaint = '';
  child.stderr.on('data', (chunk: Buffer) => (complaint += chunk.toString()));
  // Claude가 읽기 전에 끝나면 나는 오류예요. 까닭은 아래에서 stderr로 알려요.
  child.stdin.on('error', () => {});
  child.stdin.end(prompt);

  let result: ClaudeResult | undefined;
  for await (const line of createInterface({ input: child.stdout })) {
    const said = JSON.parse(line) as ClaudeEvent;
    if (said.type === 'result') result = said;
    else onEvent(said);
  }
  await closed;
  if (!result || result.is_error) {
    throw new Error(`Claude가 답을 마치지 못했어요.\n${result?.result ?? complaint}`.trim());
  }
  return result;
}

/** 스크립트에서 돌리면서 쓰는 만큼 받아요. */
export const COMMON = [
  '--print',
  '--verbose',
  '--output-format',
  'stream-json',
  '--include-partial-messages',
  '--strict-mcp-config',
];
const READ_ONLY = ['--restricted', '--permission-mode', 'dontAsk'];
