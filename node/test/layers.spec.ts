import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const SRC = join(import.meta.dirname, '../src');

/** `src` 아래에서 본 파일과 그 파일이 가져오는 것이에요. 패키지는 이름 그대로, 파일은 `src` 아래의 자리로 적어요. */
const IMPORTS = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((file) => file.endsWith('.ts'))
  .flatMap((file) =>
    [...readFileSync(join(SRC, file), 'utf8').matchAll(/from '([^']+)'|import\('([^']+)'\)/g)].map(
      (found) => {
        const from = found[1] ?? found[2];
        return { file, from: from.startsWith('.') ? relative(SRC, resolve(SRC, dirname(file), from)) : from };
      },
    ),
  );

const inside = (path: string, folder: string): boolean => path.startsWith(`${folder}/`);
const sources = IMPORTS.filter(({ file }) => !file.endsWith('.spec.ts'));

/** `features/<이름>/…`의 이름이에요. 기능 밖이면 없어요. */
const featureOf = (path: string): string | undefined => /^features\/([^/]+)\//.exec(path)?.[1];

/** 기능 안에서 파일을 두는 자리예요. 폴더는 여럿을 모으는 것만 만들어요. */
const FOLDERS = ['constants', 'dto', 'entities', 'interfaces'];

describe('서버의 층', () => {
  it('기능마다 모듈과 서비스가 하나씩 있어요', () => {
    for (const name of readdirSync(join(SRC, 'features'))) {
      const files = readdirSync(join(SRC, 'features', name));
      for (const part of ['module', 'service']) expect(files).toContain(`${name}.${part}.ts`);
    }
  });

  it('기능 안의 파일은 기능 이름으로 시작하고 폴더는 정해진 것만 둬요', () => {
    for (const name of readdirSync(join(SRC, 'features'))) {
      const entries = readdirSync(join(SRC, 'features', name), { withFileTypes: true });
      const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
      const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
      expect(folders.filter((folder) => !FOLDERS.includes(folder))).toEqual([]);
      expect(files.filter((file) => !new RegExp(`^${name}[.-]`).test(file))).toEqual([]);
    }
  });

  it('명령과 앱 모듈은 기능의 모듈과 서비스만 알아요', () => {
    const reached = sources
      .filter(({ file }) => inside(file, 'commands') || !file.includes('/'))
      .filter(({ from }) => inside(from, 'features') || inside(from, 'infrastructure'));
    const known = [
      /^features\/.*\.(module|service)\.js$/,
      // 프로젝트마다 앱을 띄우는 곳이라, 앱에 넘길 것과 띄운 앱을 기능과 운영자에게 내주는 약속은 알아요.
      /^infrastructure\/sqlite\/shared(\.module|-database)\.js$/,
      /^features\/directory\/interfaces\/running-projects\.interface\.js$/,
      /^features\/runner\/interfaces\/mac\.interface\.js$/,
      // 큰 글을 읽기 전에 러너와 CI를 알아봐야 해서, 기능의 모듈이 아니라 서버가 달아요.
      /^features\/(runner\/runner|map-sync\/map-sync)\.middleware\.js$/,
      /^features\/admin\/interfaces\/project-data\.interface\.js$/,
    ];
    expect(reached.filter(({ from }) => !known.some((path) => path.test(from)))).toEqual([]);
  });

  it('서버는 에이전트와 git, 원격을 모르고 이은 Mac에 시켜요', () => {
    const onMac = ['claude', 'codex', 'agent', 'process', 'workspace', 'remote'];
    const isOnMac = (path: string): boolean => onMac.some((name) => inside(path, `infrastructure/${name}`));
    const reached = sources.filter(
      ({ file, from }) => isOnMac(from) && !isOnMac(file) && !inside(file, 'runner'),
    );
    expect(reached).toEqual([]);
    // 러너를 거쳐서도 닿지 않게, 러너와는 약속만 함께 봐요.
    const throughRunner = sources.filter(
      ({ file, from }) => inside(from, 'runner') && !inside(file, 'runner'),
    );
    expect(throughRunner.filter(({ from }) => from !== 'runner/runner.contract.js')).toEqual([]);
  });

  it('다른 프로그램은 러너의 명령과 터미널에서 받는 곳만 띄워요', () => {
    const known = ['infrastructure/process', 'cli'];
    const reached = sources.filter(({ from }) => from === 'node:child_process');
    expect(reached.filter(({ file }) => !known.some((folder) => inside(file, folder)))).toEqual([]);
  });

  it('명령은 모두 서버 모듈을 거쳐요', () => {
    const commands = readdirSync(join(SRC, 'commands')).filter((file) => !file.endsWith('.spec.ts'));
    const through = sources
      .filter(({ from }) => from === 'server.module.js' || from === 'empty-project.js')
      .map(({ file }) => file.replace(/^commands\//, ''));
    expect(commands.filter((file) => !through.includes(file))).toEqual([]);
  });

  it('개발용 로그인은 개발용 시작점에서만 불러요', () => {
    const reached = sources.filter(({ file, from }) => inside(from, 'dev') && !inside(file, 'dev'));
    expect(reached).toEqual([]);
  });

  it('기능은 어느 원격을 읽는지 몰라요', () => {
    const named = (readdirSync(join(SRC, 'features'), { recursive: true }) as string[])
      .filter((file) => file.endsWith('.ts'))
      .filter((file) =>
        /firebase|remote ?config|ga4|google/i.test(readFileSync(join(SRC, 'features', file), 'utf8')),
      );
    expect(named).toEqual([]);
  });

  it('기능과 잇는 곳은 서버를 띄운 폴더와 환경을 보지 않고 `Place`를 받아요', () => {
    // 어느 앱의 일도 아닌 것이에요. 로그인했는지 묻는 명령을 돌릴 자리와, 명령이 깔려 있는지예요.
    const shared = ['infrastructure/agent/blocked.ts', 'infrastructure/codex/codex.command.ts'];
    const reached = (readdirSync(SRC, { recursive: true }) as string[])
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts') && !shared.includes(file))
      .filter((file) => inside(file, 'features') || inside(file, 'infrastructure'))
      .filter((file) => /process\.(cwd|env)|homedir/.test(readFileSync(join(SRC, file), 'utf8')));
    expect(reached).toEqual([]);
  });

  it('올려서 띄우는 서버의 환경 변수는 그 시작점만 읽어요', () => {
    // 터미널에서 부르는 명령과, Mac에 깔린 Codex를 찾는 것은 서버의 일이 아니에요.
    const onMac = ['cli', 'infrastructure/codex'];
    const read = (readdirSync(SRC, { recursive: true }) as string[])
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'))
      .filter((file) => !onMac.some((folder) => inside(file, folder)))
      .filter((file) => /process\.env/.test(readFileSync(join(SRC, file), 'utf8')));
    expect(read).toEqual(['hosted.ts']);
  });

  it('서버의 주인은 없어요', () => {
    // 조직과 워크스페이스, 프로젝트마다 저마다의 관리자가 정해요.
    const named = (readdirSync(SRC, { recursive: true }) as string[])
      .filter((file) => file.endsWith('.ts'))
      .filter((file) => /\bOWNER\b/.test(readFileSync(join(SRC, file), 'utf8')));
    expect(named).toEqual([]);
  });

  it('Google 인증은 원격을 잇는 곳에서만 써요', () => {
    const reached = IMPORTS.filter(({ from }) => from === 'google-auth-library');
    expect(reached.filter(({ file }) => !inside(file, 'infrastructure/remote'))).toEqual([]);
  });

  it('두는 곳은 기능의 포트와 엔티티만 알고 계산과 서비스는 몰라요', () => {
    const reached = sources
      .filter(({ file }) => inside(file, 'infrastructure'))
      .filter(({ from }) => inside(from, 'features') || inside(from, 'utils'));
    expect(reached.filter(({ from }) => !/\.(interface|entity)\.js$/.test(from))).toEqual([]);
  });

  it('기능끼리는 모듈, 서비스, 엔티티, 인터페이스, 상수, DTO, 가드로만 이어요', () => {
    const crossed = sources.filter(({ file, from }) => {
      const [own, other] = [featureOf(file), featureOf(from)];
      return own && other && own !== other;
    });
    expect(
      crossed.filter(({ from }) => !/\.(module|service|entity|interface|constant|dto|guard)\.js$/.test(from)),
    ).toEqual([]);
  });

  it('공용 도구는 기능도 NestJS도 다른 패키지도 몰라요', () => {
    const reached = sources
      .filter(({ file }) => inside(file, 'utils'))
      .filter(({ from }) => !inside(from, 'utils'));
    expect(reached).toEqual([]);
  });

  it('터미널에서 받는 곳은 Node 내장 모듈과 공용 도구, 명령만 알아서 NestJS 없이 시작해요', () => {
    const reached = sources
      .filter(({ file }) => inside(file, 'cli'))
      .filter(
        ({ from }) => !from.startsWith('node:') && !['cli', 'utils'].some((folder) => inside(from, folder)),
      );
    expect(reached.filter(({ from }) => !/^commands\/[^/]+\.command\.js$/.test(from))).toEqual([]);
  });

  it('맵의 계산은 NestJS도 두는 곳도 몰라요', () => {
    const reached = sources
      .filter(({ file }) => /^features\/[^/]+\/[^/.]+-[^/.]+\.ts$/.test(file))
      .filter(({ from }) => !inside(from, 'features') && !inside(from, 'utils'));
    expect(reached).toEqual([]);
  });
});
