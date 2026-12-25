import { join } from 'node:path';
import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { BuildAgent } from '../../features/request-build/interfaces/build-agent.interface.js';
import type { BuildTurn } from '../../features/request-build/interfaces/build-agent.interface.js';
import { buildPrompt, reworkPrompt } from '../agent/build.prompt.js';
import { failed, inside } from '../agent/build.step.js';
import type { Step } from '../agent/build.step.js';
import { guided } from '../agent/guide.prompt.js';
import { BUILD_MS } from '../agent/limits.js';
import { spawnGroup } from '../process/group.process.js';
import { lockedIn } from '../workspace/locked.js';
import { started, talkTo } from './claude.process.js';
import type { ClaudeBlock, ClaudeEvent } from './claude.process.js';

/** 스킬이 가리키는 참고 글은 사본의 밖, 플러그인을 깐 폴더에 있어요. */
const ALLOWED = ['Skill', 'Bash(mise run *)', 'Bash(mise tasks)', 'Read(~/.claude/plugins/cache/pdd/**)'];

/** 앱을 내보내거나 Xcode를 여는 태스크를 돌리지 못하게 해요. */
const DENIED = ['Bash(mise run deploy *)', 'Bash(mise run start *)'];

const WAYS = [
  '파일은 Write와 Edit로 쓰고 `rm`으로 지워요. 그 밖에 셸로 쓰는 명령은 막혀 있어요.',
  '여러 파일은 `tail -n +1 <파일>…`로 한 번에 읽어요. 셸 변수, `{a,b}`, `find -exec`가 든 명령은 막혀 있어요.',
  '앱의 도구는 `mise run <태스크>`로만 돌려요. 포맷과 린트는 `mise run lint`예요.',
  '병합 충돌을 풀었거나 기능 폴더를 추가했으면 `mise run generate`를 돌려요.',
  '`mise run check`가 통과하면 마쳐요.',
];

/** 쓰지 않는 도구와 스킬도 설명이 차례마다 다시 읽혀서, 쓰는 것만 줘요. */
const TOOLS = 'Bash,Edit,Read,Write,Skill';

/** 사본 안에서 파일을 고치고 앱의 mise 태스크를 돌릴 수 있어요. 앱에 깐 플러그인과 훅만 쓰고 이 컴퓨터의 개인 설정은 읽지 않아요. */
export class ClaudeBuildAgent extends BuildAgent {
  constructor(
    private readonly app: string,
    private readonly copies: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async build(
    turn: BuildTurn,
    schema: object,
    onStep: (step: Step) => void,
    signal: AbortSignal,
  ): Promise<{ outcome: unknown; session: string }> {
    const { request, rework } = turn;
    const folder = join(this.copies, request);
    const locked = await lockedIn(this.app, signal);
    const args = [
      ...started(this.options),
      '--setting-sources',
      'project',
      '--settings',
      JSON.stringify({ disableBundledSkills: true }),
      '--tools',
      TOOLS,
      '--permission-mode',
      'acceptEdits',
      '--allowedTools',
      ALLOWED.join(','),
      '--disallowedTools',
      [...locked.map((path) => `Edit(${path})`), ...DENIED].join(','),
      '--json-schema',
      JSON.stringify(schema),
      ...(rework?.session ? ['--resume', rework.session] : []),
    ];
    const ended = AbortSignal.any([signal, AbortSignal.timeout(BUILD_MS)]);
    const child = spawnGroup('claude', args, folder, ended);
    const { structured_output, session_id } = await talkTo(
      child,
      guided(
        rework?.session
          ? reworkPrompt(rework.problem, '고치고 `mise run check`가 통과하면')
          : buildPrompt(turn, locked, WAYS),
        this.options.guides,
      ),
      (said) => stepsOf(said, folder).forEach(onStep),
    );
    return { outcome: structured_output, session: session_id };
  }
}

function stepsOf(said: ClaudeEvent, folder: string): Step[] {
  if (said.type !== 'assistant' && said.type !== 'user') return [];
  const { content } = said.message;
  // 글로만 온 것은 스킬의 본문처럼 Claude Code가 에이전트에게 넣어 준 것이에요.
  if (typeof content === 'string') return [];
  return content.flatMap((block) => {
    if (block.type === 'tool_use') return used(block, folder);
    if (block.type === 'text' && said.type === 'assistant') return { kind: 'say', text: block.text };
    if (block.type !== 'tool_result' || !block.is_error) return [];
    const output =
      typeof block.content === 'string' ? block.content : block.content.map(({ text }) => text).join('\n');
    return failed(output);
  });
}

function used({ name, input }: Extract<ClaudeBlock, { type: 'tool_use' }>, folder: string): Step[] {
  switch (name) {
    case 'Skill':
      return [{ kind: 'skill', text: input.skill }];
    case 'Read':
      return [{ kind: 'read', text: inside(folder, input.file_path) }];
    case 'Grep':
    case 'Glob':
      return [{ kind: 'read', text: input.pattern }];
    case 'Write':
      return [{ kind: 'edit', text: inside(folder, input.file_path), detail: input.content }];
    case 'Edit':
      return [{ kind: 'edit', text: inside(folder, input.file_path), detail: changed(input) }];
    case 'Bash':
      return [{ kind: 'run', text: input.command }];
    // 답을 규격에 맞춰 내놓는 도구예요. 답은 서버가 따로 받아요.
    case 'StructuredOutput':
      return [];
    default:
      return [{ kind: 'run', text: name }];
  }
}

const changed = ({ old_string, new_string }: Record<string, string>): string =>
  [...marked('-', old_string), ...marked('+', new_string)].join('\n');

const marked = (mark: string, text: string): string[] =>
  text ? text.split('\n').map((line) => `${mark} ${line}`) : [];
