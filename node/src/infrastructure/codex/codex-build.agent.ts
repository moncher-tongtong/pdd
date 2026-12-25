import { join } from 'node:path';
import { BuildAgent } from '../../features/request-build/interfaces/build-agent.interface.js';
import type { BuildTurn } from '../../features/request-build/interfaces/build-agent.interface.js';
import { buildPrompt, reworkPrompt } from '../agent/build.prompt.js';
import { failed, inside } from '../agent/build.step.js';
import type { Step } from '../agent/build.step.js';
import { BUILD_MS } from '../agent/limits.js';
import { must } from '../workspace/command.js';
import { lockedIn } from '../workspace/locked.js';
import { confined, PROFILE } from './codex.command.js';
import { runCodex } from './codex.process.js';
import type { CodexItem } from './codex.process.js';

/** Claude Code처럼 플러그인을 사본에 깔 수 없어서, PDD와 함께 나가는 스킬의 글을 바로 읽게 해요. */
const SKILLS = join(import.meta.dirname, '..', 'skills');

const WAYS = [
  '파일은 셸로 쓰지 않고 `apply_patch`로 고쳐요. 무엇을 고쳤는지 사람이 보고 있어요.',
  '하면서 하는 말은 한국어 해요체로 짧게 적어요.',
  `스킬은 \`${SKILLS}/<이름>/SKILL.md\`에 있어요. \`pdd-swift:<이름>\`을 쓰라고 하면 그 파일을 읽고 따라요.`,
  '`mise`와 `git add`, 네트워크는 막혀 있어요. 스킬이 돌리라고 해도 건너뛰어요. 마치면 Nod가 `mise run generate`와 `mise run check`를 돌리고 통과하지 못한 것을 알려 줘요.',
];

const COMMON_GIT = ['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'];

/** 사본만 고칠 수 있고, 사본과 스킬과 앱 저장소의 기록만 읽을 수 있는 샌드박스에서 돌려요. */
export class CodexBuildAgent extends BuildAgent {
  constructor(
    private readonly app: string,
    private readonly copies: string,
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
    const history = (await must(COMMON_GIT, folder, signal)).trim();
    const { answer, session } = await runCodex(
      {
        folder,
        prompt: rework?.session
          ? reworkPrompt(rework.problem, '고친 뒤')
          : buildPrompt(turn, await lockedIn(this.app, signal), WAYS),
        schema,
        options: settings({ default_permissions: PROFILE, ...confined('write', [SKILLS, history]) }),
        session: rework?.session,
      },
      AbortSignal.any([signal, AbortSignal.timeout(BUILD_MS)]),
      (item) => stepsOf(item, folder).forEach(onStep),
    );
    return { outcome: answer, session };
  }
}

/** `codex exec`은 설정을 하나씩 TOML로 받아요. */
const settings = (config: object): string[] =>
  Object.entries(config).flatMap(([key, value]) => ['-c', `${key}=${toml(value)}`]);

function toml(value: string | object): string {
  if (typeof value === 'string') return JSON.stringify(value);
  const pairs = Object.entries(value) as [string, string | object][];
  return `{${pairs.map(([key, inner]) => `${JSON.stringify(key)}=${toml(inner)}`).join(',')}}`;
}

function stepsOf(item: CodexItem, folder: string): Step[] {
  if (item.type === 'agent_message') return [{ kind: 'say', text: item.text }];
  if (item.type === 'file_change')
    return item.status === 'completed'
      ? item.changes.map(({ path }) => ({ kind: 'edit', text: inside(folder, path) }))
      : [];
  if (item.status === 'in_progress') return [{ kind: 'run', text: typed(item.command) }];
  if (item.status === 'completed') return [];
  return [failed(item.aggregated_output || `종료 코드 ${item.exit_code}`)];
}

/** `/bin/zsh -lc '…'`처럼 셸에 넘기느라 감싼 것을 벗겨요. */
function typed(command: string): string {
  const wrapped = /^\S+ -lc (.*)$/s.exec(command);
  if (!wrapped) return command;
  return wrapped[1].replace(
    /'([^']*)'|"((?:\\.|[^"\\])*)"/gs,
    (_, single?: string, double = '') => single ?? double.replace(/\\(.)/gs, '$1'),
  );
}
