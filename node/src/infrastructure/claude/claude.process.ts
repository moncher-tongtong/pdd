import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { guided } from '../agent/guide.prompt.js';
import { answering } from '../agent/limits.js';
import { spawnGroup } from '../process/group.process.js';
import { readLines } from '../process/lines.process.js';

export const MISSING = 'Claude Code를 실행하지 못했어요. claude 명령이 설치돼 있는지 확인해 주세요.';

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
 * 앱의 설정과 훅은 읽지 않아요. `args`로 준 도구만 쓸 수 있어요.
 */
export function runClaude(
  app: string,
  options: AgentOptions,
  args: string[],
  prompt: string,
  onStream: (event: StreamEvent) => void = () => {},
  signal?: AbortSignal,
): Promise<ClaudeResult> {
  const child = spawnGroup('claude', [...started(options), ...READ_ONLY, ...args], app, answering(signal));
  return talkTo(child, guided(prompt, options.guides), (said) => {
    if (said.type === 'stream_event') onStream(said.event);
  });
}

/** 띄운 Claude Code에 말하고 마칠 때까지 기다려요. */
export async function talkTo(
  child: ReturnType<typeof spawnGroup>,
  prompt: string,
  onEvent: (said: ClaudeEvent) => void,
): Promise<ClaudeResult> {
  let result: ClaudeResult | undefined;
  const closed = readLines<ClaudeEvent>(child, MISSING, (said) => {
    if (said.type === 'result') result = said;
    else onEvent(said);
  });
  child.stdin.end(prompt);
  const complaint = await closed;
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
  '--no-chrome',
];
export const READ_ONLY = ['--restricted', '--permission-mode', 'dontAsk'];

/** 어느 일이든 앞에 붙여요. 고른 모델과 깊이가 여기에 들어가요. */
export const started = ({ model, effort }: AgentOptions): string[] => [
  ...COMMON,
  ...(model ? ['--model', model] : []),
  ...(effort ? ['--effort', effort] : []),
];
