import { isAbsolute, relative } from 'node:path';
import type { BuildStep } from '../../features/request-build/entities/request-build.entity.js';
import { BuildAgent } from '../../features/request-build/interfaces/build-agent.interface.js';
import type { BuildTurn } from '../../features/request-build/interfaces/build-agent.interface.js';
import { spawnGroup } from '../process/group.process.js';
import { COMMON, talkTo } from './claude.process.js';
import type { ClaudeBlock, ClaudeEvent } from './claude.process.js';

const TIMEOUT_MS = 90 * 60_000;

/** 검사를 느슨하게 하거나, 사람이 정한 것을 바꾸거나, 앱을 내보내거나, 끝나지 않는 태스크를 돌리지 못하게 해요. */
const DENIED = [
  'Edit(mise.toml)',
  'Edit(mise.lock)',
  'Edit(.swiftlint.yml)',
  'Edit(.swiftformat)',
  'Edit(.periphery.yml)',
  'Edit(.githooks/**)',
  'Edit(.claude/**)',
  'Edit(product/prd/**)',
  'Bash(mise run deploy *)',
  'Bash(mise run start *)',
  'Bash(mise run map:live *)',
];

/** 실패한 까닭으로 보여 줄 만큼만 남기는 출력의 끝부분이에요. */
const TAIL = 1500;

const task = (requestId: string): string => `\
\`product/prd/${requestId}.json\`에 사람들이 함께 확정한 PRD가 있어요. 이 앱에 그대로 만들어요.

- 만들 것은 PRD가 정해요. PRD에 없는 것을 더하지 않고 \`excluded\`에 있는 것은 하지 않아요.
- \`events\`에 적힌 행동은 하나도 빠짐없이 이벤트로 남겨요. 이미 있는 이벤트가 그 행동을 남기면 그것을 써요. 비었으면 이벤트를 새로 만들지 않아요.
- 새 기능이면 \`pdd-swift:add-feature\`, 이미 있는 것을 고치면 \`pdd-swift:change-code\` 스킬로 시작해요. 스킬이 사용자에게 받으라는 것은 PRD에서 찾아요.
- \`check\`가 \`test\`인 규칙은 하나도 빠짐없이 테스트로 확인해요. \`screen\`인 규칙은 만들기만 하고 맵에는 \`tests\` 칸 없이 적어요. 화면은 나중에 따로 봐요.
- 규칙을 \`product/map.json\`에 적을 때는 PRD의 \`id\`와 문장을 그대로 써요.
- 파일은 Write와 Edit로 써요. 셸로 쓰는 명령은 막혀 있어요.
- 만들던 것이 있으면 이어서 해요. 병합 충돌 표시가 남아 있으면 먼저 풀고 \`mise run generate\`를 돌려요.
- 커밋하지 않아요. \`mise run check\`가 통과하면 마쳐요.

마치면 이렇게 답해요.
- \`covered\`: \`check\`가 \`test\`인 규칙마다 그것을 확인하는 테스트. \`HelloButtonModelTests/인사하면 인사말이 보여요\`처럼 스위트의 타입 이름과 \`@Test\`에 적은 이름을 \`/\`로 이어요.
- \`counted\`: \`events\`에 적힌 행동마다 그것을 남기는 이벤트. \`event\`에는 PRD의 문장을 글자 그대로, \`key\`에는 \`Event\` enum에 적은 원격의 키를 적어요.
- \`question\`: PRD에도 코드에도 답이 없어서 사람이 정해야만 이어 갈 수 있을 때만 적고 멈춰요. 스스로 정해도 되는 것은 묻지 않아요.`;

const reworked = (problem: string): string => `\
만든 것을 다시 검사했더니 다음에서 걸렸어요. 고치고 \`mise run check\`가 통과하면 같은 모양으로 다시 답해요.

${problem}`;

/** 사본 안에서 파일을 고치고 앱의 mise 태스크를 돌릴 수 있어요. 앱에 깐 플러그인과 훅만 쓰고 이 컴퓨터의 개인 설정은 읽지 않아요. */
export class ClaudeBuildAgent extends BuildAgent {
  async build(
    { folder, requestId, rework }: BuildTurn,
    schema: object,
    onStep: (step: Omit<BuildStep, 'at'>) => void,
    signal: AbortSignal,
  ): Promise<{ outcome: unknown; session: string }> {
    const options = [
      ...COMMON,
      '--setting-sources',
      'project',
      '--permission-mode',
      'acceptEdits',
      '--allowedTools',
      'Skill,Bash(mise run *)',
      '--disallowedTools',
      DENIED.join(','),
      '--json-schema',
      JSON.stringify(schema),
      ...(rework ? ['--resume', rework.session] : []),
    ];
    const ended = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
    const child = spawnGroup('claude', options, folder, ended);
    const { structured_output, session_id } = await talkTo(
      child,
      rework ? reworked(rework.problem) : task(requestId),
      (said) => stepsOf(said, folder).forEach(onStep),
    );
    return { outcome: structured_output, session: session_id };
  }
}

function stepsOf(said: ClaudeEvent, folder: string): Omit<BuildStep, 'at'>[] {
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
    return { kind: 'failed', text: output.slice(-TAIL).trim() };
  });
}

function used(
  { name, input }: Extract<ClaudeBlock, { type: 'tool_use' }>,
  folder: string,
): Omit<BuildStep, 'at'>[] {
  const inside = (path: string): string => (isAbsolute(path) ? relative(folder, path) : path);
  switch (name) {
    case 'Skill':
      return [{ kind: 'skill', text: input.skill }];
    case 'Read':
      return [{ kind: 'read', text: inside(input.file_path) }];
    case 'Grep':
    case 'Glob':
      return [{ kind: 'read', text: input.pattern }];
    case 'Write':
      return [{ kind: 'edit', text: inside(input.file_path), detail: input.content }];
    case 'Edit':
      return [{ kind: 'edit', text: inside(input.file_path), detail: changed(input) }];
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
