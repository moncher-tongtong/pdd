import { list, text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';
import type { BuildTaskKind } from '../../task/entities/task.entity.js';
import type { BuildState } from '../entities/request-build.entity.js';

/**
 * - `none`: 확정한 PRD가 없어요. 확정한 PRD가 바뀌면 다시 여기로 돌아와요.
 * - `ready`: 확정했지만 아직 만들지 않았어요.
 * - `queued`: 앞의 요청을 만드는 동안 기다려요.
 * - `building`: 에이전트가 코드와 테스트를 쓰고 있어요.
 * - `checking`: 앱의 검사를 돌리고 규칙마다 통과한 테스트가, 셀 행동마다 이벤트가 있는지 봐요.
 * - `asking`: 만들다 막혀서 물은 것의 답을 기다려요. 답하면 저절로 이어서 만들어요.
 * - `built`: 검사를 모두 통과했지만 아직 `main`에 합치지 않았어요.
 * - `merging`: `main`에 합치고 있어요. 그사이 `main`이 바뀌었으면 합친 것을 다시 검사하느라 오래 걸려요.
 * - `merged`: `main`에 합쳐서 맵에도 나와요.
 * - `canceling`: 취소를 받고, 하던 일이 모두 꺼지기를 기다려요. 꺼지면 `stopped`나 `built`가 돼요.
 * - `stopped`: 만들지 못하고 멈췄어요.
 */
export const BUILD_STATES = [
  'none',
  'ready',
  'queued',
  'building',
  'checking',
  'asking',
  'built',
  'merging',
  'merged',
  'canceling',
  'stopped',
] as const;

/** 상태마다 사람에게 올릴 결정이에요. 비어 있으면 저절로 넘어가거나 이미 다른 결정을 기다려요. */
export const BUILD_DECISIONS: Record<BuildState, BuildTaskKind | undefined> = {
  none: undefined,
  ready: 'build',
  queued: undefined,
  building: undefined,
  checking: undefined,
  asking: undefined,
  built: 'merge',
  merging: undefined,
  merged: undefined,
  canceling: undefined,
  stopped: 'build',
};

/**
 * - `stage`: 서버가 다음 단계로 넘어갔어요.
 * - `say`: 에이전트가 말했어요.
 * - `skill`, `read`, `edit`, `run`: 에이전트가 스킬을 부르거나, 파일을 읽거나 고치거나, 그 밖의 도구를 썼어요.
 * - `failed`: 방금 한 일이 막히거나 실패했어요.
 */
export const STEP_KINDS = ['stage', 'say', 'skill', 'read', 'edit', 'run', 'failed'] as const;

export const CHANGE_KINDS = ['added', 'modified', 'renamed', 'deleted'] as const;

/**
 * 검사를 느슨하게 하거나 사람이 정한 것을 바꾸지 못하게, 에이전트가 고친 것을 받지 않는 경로예요.
 *
 * mise는 `mise.toml` 말고도 여러 자리에서 태스크를 읽고, 린트 설정은 안쪽 폴더의 것이 이겨요.
 */
export const LOCKED_PATHS = [
  'mise.toml',
  'mise.lock',
  '.mise*.toml',
  '.config/mise*.toml',
  'mise-tasks/**',
  '.mise-tasks/**',
  'mise/**',
  '.mise/**',
  '.config/mise/**',
  '**/.gitignore',
  '**/.swiftlint.yml',
  '**/.swiftformat',
  '.periphery.yml',
  '.githooks/**',
  '.claude/**',
  'product/prd/**',
] as const;

/** 검사에 걸린 것을 사람에게 묻지 않고 에이전트에게 돌려보내는 횟수예요. */
export const MAX_REWORKS = 2;

export const BUILD_SPECS: Specs = {
  outcome: {
    counted: list('count', 0, true),
    ask: { type: 'object', of: 'ask' },
  },
  ask: { topic: { type: 'id' }, question: text, why: text, suggestion: text },
  count: { event: text, key: text },
};
