import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appName, init, steps } from './scaffold.js';

const TEMPLATE = join(import.meta.dirname, '../../../template/swift');
const NAMES = { platform: 'mac', name: 'Shop', bundle: 'dev.shop', version: '1.2.3' } as const;

describe('init', () => {
  it('폴더 이름을 앱 이름으로 바꿔요', () => {
    expect(appName('/work/my-shop')).toBe('MyShop');
  });

  it('템플릿의 이름을 앱 저장소의 이름으로 적어요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    const { written, kept } = await init(TEMPLATE, into, NAMES);
    expect(kept).toEqual([]);
    expect(written).toEqual(
      expect.arrayContaining([
        '.gitignore',
        'App/Sources/ShopApp.swift',
        'Server/.oxlintrc.json',
        'mise.toml',
        'product/map.json',
      ]),
    );
    expect(written.filter((path) => /(^|\/)dot-|\.tmpl$|__/.test(path))).toEqual([]);
  });

  it('빈칸을 앱의 값으로 채워요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    const { written } = await init(TEMPLATE, into, NAMES);
    const left = written.filter((path) => /__[A-Z_]+__/.test(readFileSync(join(into, path), 'utf8')));
    expect(left).toEqual([]);
    expect(readFileSync(join(into, 'App/Sources/ShopApp.swift'), 'utf8')).toContain('struct ShopApp: App');
    expect(readFileSync(join(into, 'Tuist/ProjectDescriptionHelpers/Settings.swift'), 'utf8')).toContain(
      'bundlePrefix = "dev.shop"',
    );
    expect(readFileSync(join(into, 'mise.toml'), 'utf8')).toContain('"http:pdd" = { version = "1.2.3"');
  });

  it('npm으로 깔았던 옛 `pdd`가 먼저 잡히지 않게 node보다 앞에 적어요', () => {
    const tools = readFileSync(join(TEMPLATE, 'mise.toml.tmpl'), 'utf8').split('\n[tools]\n')[1];
    expect(tools?.match(/^("http:pdd"|node) =/gm)).toEqual(['"http:pdd" =', 'node =']);
  });

  it.each([
    ['mac', 'platform=macOS,arch=arm64', '[.mac]'],
    ['ios', 'platform=iOS Simulator,name=iPhone 17e', '[.iPhone, .iPad]'],
  ] as const)('%s 앱이 도는 기기를 적어요', async (platform, destination, devices) => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    await init(TEMPLATE, into, { ...NAMES, platform });
    expect(readFileSync(join(into, 'mise.toml'), 'utf8')).toContain(`DESTINATION = "${destination}"`);
    expect(readFileSync(join(into, 'Tuist/ProjectDescriptionHelpers/Settings.swift'), 'utf8')).toContain(
      devices,
    );
  });

  it('화면을 누르는 도구는 앱이 도는 기기의 것만 적어요', async () => {
    const screen = async (platform: 'mac' | 'ios'): Promise<string> => {
      const into = mkdtempSync(join(tmpdir(), 'pdd-'));
      const { written } = await init(TEMPLATE, into, { ...NAMES, platform });
      expect(written.filter((path) => /\/Screen\b/.test(path))).toEqual(['Tests/Sources/Screen.swift']);
      return readFileSync(join(into, 'Tests/Sources/Screen.swift'), 'utf8');
    };
    expect(await screen('mac')).toContain('import AppKit');
    expect(await screen('ios')).toContain('import UIKit');
  });

  it.each(['mac', 'ios'] as const)('기기에 묶인 줄은 %s 앱에 맞는 것만 적어요', async (platform) => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    const { written } = await init(TEMPLATE, into, { ...NAMES, platform });
    const texts = written.map((path) => readFileSync(join(into, path), 'utf8'));
    expect(texts.filter((text) => /^\s*(#|\/\/) (mac|ios) \{$/m.test(text))).toEqual([]);
    expect(texts.some((text) => text.includes('[tasks.qa]'))).toBe(platform === 'ios');
    expect(written.includes('QA/Sources/Phone.swift')).toBe(platform === 'ios');
  });

  it('git 훅은 실행할 수 있게 적어요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    await init(TEMPLATE, into, NAMES);
    expect(statSync(join(into, '.githooks/pre-push')).mode & 0o100).toBe(0o100);
  });

  it('이미 있는 파일은 덮어쓰지 않아요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    writeFileSync(join(into, 'README.md'), '내 글');
    const { written, kept } = await init(TEMPLATE, into, NAMES);
    expect(kept).toEqual(['README.md']);
    expect(written).not.toContain('README.md');
    expect(readFileSync(join(into, 'README.md'), 'utf8')).toBe('내 글');
  });

  it('이 버전의 플러그인을 프로젝트 설정에 깔아요', () => {
    const commands = steps(mkdtempSync(join(tmpdir(), 'pdd-')), '1.2.3').map((command) => command.join(' '));
    expect(commands).toContain(
      'claude plugin marketplace add moncher-tongtong/pdd#v1.2.3 --scope project --sparse .claude-plugin plugins',
    );
    expect(commands).toContain('claude plugin install pdd-swift@pdd --scope project');
  });

  it('커밋이 없으면 main에 첫 커밋까지 하고, 이미 쓰던 저장소에는 커밋하지 않아요', () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    const git = (): string[] =>
      steps(into, '1.2.3')
        .filter(([command]) => command === 'git')
        .map(([, name]) => name);
    expect(git()).toEqual(['init', 'add', 'commit']);
    execFileSync('git', ['init', '--quiet'], { cwd: into });
    expect(git()).toEqual(['add', 'commit']);
    const who = ['-c', 'user.name=t', '-c', 'user.email=t@t'];
    execFileSync('git', [...who, 'commit', '--quiet', '--allow-empty', '-m', '처음'], { cwd: into });
    expect(git()).toEqual([]);
  });
});
