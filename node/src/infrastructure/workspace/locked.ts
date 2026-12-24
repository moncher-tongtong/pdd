import { miseEnv } from './mise-env.js';

/** mise는 `mise.toml` 말고도 여러 자리에서 태스크를 읽고, 린트 설정은 안쪽 폴더의 것이 이겨요. */
const LOCKED_PATHS = [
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
];

/**
 * 검사를 느슨하게 하거나 사람이 정한 것을 바꾸지 못하게, 에이전트가 고친 것을 받지 않는 경로예요. 앱이 스스로 막아 둔
 * 것은 앱의 `mise.toml`에 적혀 있어요.
 *
 * `app`은 앱 저장소예요. 사본의 `mise.toml`은 에이전트가 고칠 수 있어요.
 */
export async function lockedIn(app: string, signal: AbortSignal): Promise<string[]> {
  const { LOCKED = '' } = await miseEnv(app, signal);
  return [...LOCKED_PATHS, ...LOCKED.split(/\s+/).filter(Boolean)];
}
