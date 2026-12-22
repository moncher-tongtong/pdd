import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type {
  FeatureRequest,
  Verdict,
} from '../../features/feature-request/entities/feature-request.entity.js';
import { AppWorkspace } from '../../features/feature-request/interfaces/app-workspace.interface.js';
import * as agent from './agent.js';
import { must, run } from './command.js';
import type { Place } from './command.js';

const MAIN = 'main';

/** 프로젝트에 깐 플러그인은 그 폴더에서만 불려서 사본마다 따로 깔고 지워요. */
const plugin = (action: 'install' | 'uninstall'): string[] => [
  'claude',
  'plugin',
  action,
  'pdd-swift@pdd',
  '--scope',
  'project',
];

/** 이 컴퓨터에서만 쓰는 설정이에요. git에 없어서 사본에는 따로 옮겨야 해요. */
const LOCAL_SETTINGS = 'mise.local.toml';

const branch = (request: FeatureRequest): string => `request/${request.id}`;

/** `xcresulttool export attachments`가 적는 목록이에요. */
type Manifest = { attachments: { exportedFileName: string; suggestedHumanReadableName: string }[] }[];

/** 요청마다 앱 저장소의 워크트리를 하나씩 만들어 그 안에서 일해요. */
export class GitAppWorkspace extends AppWorkspace {
  /** `app`은 앱 저장소이고 `root`는 요청마다 폴더를 두는 곳이에요. */
  constructor(
    private readonly app: string,
    private readonly root: string,
  ) {
    super();
  }

  async implement(request: FeatureRequest, signal: AbortSignal): Promise<{ question?: string }> {
    const place = this.place(request, signal);
    await this.open(request, place);
    const answer = await agent.implement(request, place);
    await this.commit(`${request.label} 기능을 만듦`, '.', place);
    return answer;
  }

  async check(request: FeatureRequest, signal: AbortSignal): Promise<{ problem?: string }> {
    const { ok, tail } = await run(['mise', 'run', 'check'], this.place(request, signal));
    return ok ? {} : { problem: `\`mise run check\`가 실패했어요.\n${tail}` };
  }

  async inspect(
    request: FeatureRequest,
    signal: AbortSignal,
  ): Promise<{ verdicts: Verdict[]; problem?: string }> {
    const place = this.place(request, signal);
    const { verdicts } = await agent.inspect(request, place);
    const { ok, tail } = await run(['mise', 'run', 'qa'], place);
    await this.commit(`${request.label} 기능을 화면에서 확인하는 테스트를 더함`, 'UITests', place);
    const missing = this.keepScreenshots(request);
    const problems = [
      ...verdicts.flatMap(({ passed, note }, i) => (passed ? [] : [`${request.rules[i]}: ${note}`])),
      ...missing.map((rule) => `${rule}: 확인한 화면이 없어요`),
      ...(ok ? [] : [`\`mise run qa\`가 실패했어요.\n${tail}`]),
    ];
    return { verdicts, problem: problems.join('\n') || undefined };
  }

  async survey(
    request: FeatureRequest,
    signal: AbortSignal,
  ): Promise<{ definition: unknown; structure: unknown }> {
    const place = this.place(request, signal);
    return {
      definition: JSON.parse(readFileSync(join(place.cwd, 'product/map.json'), 'utf8')),
      structure: JSON.parse(await must(['mise', 'run', '--quiet', 'structure'], place)),
    };
  }

  async deploy(request: FeatureRequest, signal: AbortSignal): Promise<{ behind: boolean }> {
    const place = this.place(request, signal);
    const { ok: current } = await run(['git', 'merge-base', '--is-ancestor', MAIN, 'HEAD'], place);
    if (!current) return { behind: true };
    const app = { ...place, cwd: this.app };
    const onMain = (await must(['git', 'branch', '--show-current'], app)).trim() === MAIN;
    await must(
      onMain
        ? ['git', 'merge', '--ff-only', branch(request)]
        : ['git', 'fetch', '.', `${branch(request)}:${MAIN}`],
      app,
    );
    if ((await must(['git', 'remote'], app)).split('\n').includes('origin')) {
      await must(['git', 'push', 'origin', MAIN], app);
    }
    await must(['env', `RELEASE_NOTES=${request.can}`, 'mise', 'run', 'deploy'], place);
    return { behind: false };
  }

  async close(request: FeatureRequest): Promise<void> {
    if (!existsSync(this.copy(request))) return;
    // 준비하다 멈춘 사본에는 플러그인이 없을 수 있어요.
    await run(plugin('uninstall'), this.place(request));
    const place = { ...this.place(request), cwd: this.app };
    await must(['git', 'worktree', 'remove', '--force', this.copy(request)], place);
    await must(['git', 'branch', '-D', branch(request)], place);
  }

  screenshot(id: string, rule: number): Buffer | undefined {
    const file = join(this.root, id, 'screenshots', `${rule}.png`);
    return existsSync(file) ? readFileSync(file) : undefined;
  }

  private copy(request: FeatureRequest): string {
    return join(this.root, request.id, 'app');
  }

  private place(request: FeatureRequest, signal?: AbortSignal): Place {
    return { cwd: this.copy(request), log: join(this.root, request.id, 'log.txt'), signal };
  }

  /** 처음이면 main에서 갈라 도구를 갖추고, 이어서 하는 것이면 그 사이 바뀐 main을 합쳐요. */
  private async open(request: FeatureRequest, place: Place): Promise<void> {
    if (existsSync(place.cwd)) {
      const { ok } = await run(['git', 'merge', '--no-edit', MAIN], place);
      // 충돌하면 표시를 남긴 채로 두고 에이전트가 풀어요. 표시가 든 설정으로는 도구를 갖출 수 없어요.
      if (!ok) return;
    } else {
      await must(['git', 'worktree', 'add', '-b', branch(request), place.cwd, MAIN], {
        ...place,
        cwd: this.app,
      });
    }
    const settings = join(this.app, LOCAL_SETTINGS);
    if (existsSync(settings)) copyFileSync(settings, join(place.cwd, LOCAL_SETTINGS));
    await must(['mise', 'trust'], place);
    await must(['mise', 'install'], place);
    await must(['mise', 'exec', '--', 'npm', 'ci'], place);
    await must(['mise', 'run', 'generate'], place);
    await must(plugin('install'), place);
  }

  private async commit(message: string, path: string, place: Place): Promise<void> {
    await must(['git', 'add', '--all', path], place);
    await must(['git', 'reset', '--quiet', '--', LOCAL_SETTINGS], place);
    const { ok: unchanged } = await run(['git', 'diff', '--cached', '--quiet'], place);
    // 충돌을 우리 쪽 그대로 풀면 바뀐 것이 없어도 병합은 커밋해야 끝나요.
    const { ok: merging } = await run(['git', 'rev-parse', '--quiet', '--verify', 'MERGE_HEAD'], place);
    if (!unchanged || merging) await must(['git', 'commit', '-m', message], place);
  }

  /** 규칙마다 `rule-<번호>`로 남긴 화면을 옮겨 두고, 화면이 없는 규칙을 돌려줘요. */
  private keepScreenshots(request: FeatureRequest): string[] {
    const from = join(this.copy(request), '.build/qa');
    const to = join(this.root, request.id, 'screenshots');
    rmSync(to, { recursive: true, force: true });
    mkdirSync(to);
    const list = join(from, 'manifest.json');
    const taken = existsSync(list)
      ? (JSON.parse(readFileSync(list, 'utf8')) as Manifest).flatMap(({ attachments }) => attachments)
      : [];
    return request.rules.filter((_, i) => {
      const found = taken.find((shot) => shot.suggestedHumanReadableName.startsWith(`rule-${i + 1}_`));
      if (found) copyFileSync(join(from, found.exportedFileName), join(to, `${i}.png`));
      return !found;
    });
  }
}
