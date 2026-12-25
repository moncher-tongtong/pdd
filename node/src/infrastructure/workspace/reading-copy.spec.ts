import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refreshReadingCopy } from './reading-copy.js';

describe('에이전트가 읽는 앱의 main', () => {
  const { signal } = new AbortController();
  let home: string;
  let app: string;
  let copy: string;
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: app, encoding: 'utf8' });
  const commit = (file: string, content: string): void => {
    writeFileSync(join(app, file), content);
    git('add', file);
    git('commit', '--quiet', '-m', file);
  };
  const refresh = (): Promise<void> => refreshReadingCopy(app, copy, signal);
  const files = (): string[] => readdirSync(copy).toSorted();

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'pdd-reading-'));
    app = join(home, 'Shop');
    execFileSync('git', ['init', '--quiet', '-b', 'main', app]);
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    copy = join(home, 'copies', 'main');
  });
  afterEach(() => rmSync(home, { recursive: true }));

  it('다른 브랜치에서 일하고 있어도 `main`에 올린 파일만 있어요', async () => {
    commit('.gitignore', 'mise.local.toml\n');
    commit('App.swift', 'main');
    git('checkout', '--quiet', '-b', 'mine');
    commit('App.swift', 'mine');
    writeFileSync(join(app, 'mise.local.toml'), '');
    writeFileSync(join(app, '적던 것.swift'), '');
    await refresh();
    expect(files()).toEqual(['.git', '.gitignore', 'App.swift']);
    expect(readFileSync(join(copy, 'App.swift'), 'utf8')).toBe('main');
  });

  it('앱의 git 훅이 새 사본에 옮겨 두는 비밀은 들어오지 않아요', async () => {
    const hook = `#!/bin/sh\necho SECRET=1 > "$(git rev-parse --show-toplevel)/.env"\n`;
    writeFileSync(join(app, '.git', 'hooks', 'post-checkout'), hook, { mode: 0o755 });
    commit('App.swift', '하나');
    await refresh();
    commit('App.swift', '둘');
    await refresh();
    expect(files()).toEqual(['.git', 'App.swift']);
  });

  it('사본에서 고친 것이 있어도 그사이 바뀐 `main`으로 맞춰요', async () => {
    commit('App.swift', '하나');
    await refresh();
    writeFileSync(join(copy, 'App.swift'), '사본에서 고친 것');
    commit('App.swift', '둘');
    await refresh();
    expect(readFileSync(join(copy, 'App.swift'), 'utf8')).toBe('둘');
  });

  it('사본을 만들다 꺼져서 잠긴 채여도 새로 꺼내요', async () => {
    commit('App.swift', 'main');
    await refresh();
    for (const left of ['locked', 'index.lock']) writeFileSync(join(app, '.git/worktrees/main', left), '');
    rmSync(join(copy, 'App.swift'));
    await refresh();
    expect(files()).toEqual(['.git', 'App.swift']);
  });

  it('앱 저장소를 옮겨도 새 자리의 것을 읽어요', async () => {
    commit('App.swift', '하나');
    await refresh();
    renameSync(app, join(home, 'Moved'));
    app = join(home, 'Moved');
    commit('App.swift', '둘');
    await refresh();
    expect(readFileSync(join(copy, 'App.swift'), 'utf8')).toBe('둘');
  });

  it('앞의 폴더를 둔 채 새로 받은 폴더로 바꿔도 새 폴더의 것을 읽어요', async () => {
    commit('App.swift', '하나');
    await refresh();
    execFileSync('git', ['clone', '--quiet', app, join(home, 'Fresh')]);
    app = join(home, 'Fresh');
    git('config', 'user.name', 't');
    git('config', 'user.email', 't@t');
    commit('App.swift', '둘');
    await refresh();
    expect(readFileSync(join(copy, 'App.swift'), 'utf8')).toBe('둘');
  });

  it('사본의 폴더만 남아 있으면 바깥 저장소에서 고치던 것은 두고 새로 꺼내요', async () => {
    commit('App.swift', 'main');
    const outside = (...args: string[]): string => git('-C', home, ...args);
    outside('init', '--quiet', '-b', 'main');
    writeFileSync(join(home, '메모.md'), '올린 것');
    outside('add', '메모.md');
    outside('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', '메모');
    writeFileSync(join(home, '메모.md'), '고치던 것');
    mkdirSync(copy, { recursive: true });
    await refresh();
    expect(readFileSync(join(home, '메모.md'), 'utf8')).toBe('고치던 것');
    expect(outside('branch', '--show-current')).toBe('main\n');
    expect(files()).toEqual(['.git', 'App.swift']);
  });

  it('커밋이 없는 앱이면 무엇을 해야 하는지 알려요', async () => {
    await expect(refresh()).rejects.toThrow(
      '앱 폴더의 `main` 브랜치에 커밋이 있어야 AI가 앱을 읽을 수 있어요.',
    );
  });
});
