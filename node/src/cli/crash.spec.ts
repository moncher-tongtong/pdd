import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crash } from './crash.js';

const SINCE = '1798000000';
const PLACE = 'EXC_BREAKPOINT SIGTRAP\n  Shop HelloView.body.getter HelloView.swift:12';

const REPORT = {
  procPath: '/Apps/Shop.app/Shop',
  exception: { type: 'EXC_BREAKPOINT', signal: 'SIGTRAP' },
  usedImages: [{ name: 'Shop.debug.dylib' }, { name: 'SwiftUI' }],
  threads: [
    { frames: [{ imageIndex: 1, symbol: 'wait' }] },
    {
      triggered: true,
      frames: [
        { imageIndex: 1 },
        { imageIndex: 1, symbol: 'draw' },
        { imageIndex: 0, symbol: 'HelloView.body.getter', sourceFile: 'HelloView.swift', sourceLine: 12 },
        { imageIndex: 0, symbol: 'made', sourceFile: '@__swiftmacro_1', sourceLine: 3 },
      ],
    },
  ],
};

const NO_PLACES = '꺼진 자리는 남아 있지 않아요. Mac은 앱마다 하루에 25개까지만 적어 둬요.';
const NO_REASON = '까닭을 남기지 않았어요. 정수가 넘치거나 잘못된 메모리를 읽으면 그래요.';
const FULL = 'FAILED: Log limit exceeded';

describe('pdd crash', () => {
  let folder: string;
  let shown: string[];

  const run = (): Promise<number> => crash(['Shop', '--in', join(folder, '우리 앱'), '--since', SINCE]);

  /** Mac의 로그인 척해요. 물은 말은 `asked`에 남아요. */
  const log = (...lines: [thread: number, message: string][]): void => {
    const text = lines.map(([threadID, eventMessage]) => JSON.stringify({ threadID, eventMessage }));
    writeFileSync(join(folder, 'lines'), [...text, '{"count":1,"finished":1}', ''].join('\n'));
  };
  const started = (thread: number): [number, string] => [thread, 'Parsing corpse data for pid 12'];
  const asi = (thread: number, reason: string, library = 'AppKit'): [number, string] => [
    thread,
    `ASI found [${library}] (sensitive) '${reason}'`,
  ];
  const died = (thread: number, result: string, app = '우리 앱/Shop'): [number, string][] => [
    // Mac은 폴더의 이름을 자모로 풀어 적어요.
    [
      thread,
      `loadStoreInfo [platform 1] com.example.shop from ${pathToFileURL(join(folder, `${app}.app`).normalize('NFD')).href}/`,
    ],
    [thread, `client log create type 309 result ${result}`],
  ];
  const report = (body: object = REPORT): string => {
    const path = join(folder, 'Shop.ips');
    writeFileSync(path, `{"app_name":"Shop"}\n${JSON.stringify(body, null, 2)}`);
    return `success: ${path}`;
  };

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'pdd-crash-spec-'));
    const command = join(folder, 'log');
    writeFileSync(command, `#!/bin/sh\necho "$*" > ${folder}/asked\ncat ${folder}/lines\n`);
    chmodSync(command, 0o755);
    vi.stubEnv('PATH', `${folder}:${process.env['PATH']}`);
    shown = [];
    vi.spyOn(console, 'error').mockImplementation((line: string) => void shown.push(line));
  });

  afterEach(() => vi.unstubAllEnvs());

  it('까닭과 앱의 코드에서 꺼진 자리를 보여요', async () => {
    log(
      started(1),
      asi(1, 'dyld config: …', 'dyld'),
      asi(1, 'CoreSymbolication - …', 'CoreSymbolicationDT'),
      asi(1, "height (9000) greater than\n'8192'.\n", 'Metal'),
      ...died(1, report()),
    );
    expect(await run()).toBe(0);
    expect(shown).toEqual([`앱이 꺼졌어요. height (9000) greater than\n'8192'.\n  ${PLACE}`]);
    expect(readFileSync(join(folder, 'asked'), 'utf8')).toContain(
      `--start @${SINCE} --predicate process BEGINSWITH "ReportCrash"`,
    );
  });

  it('까닭을 남기지 않으면 어떻게 꺼졌는지를, 앱의 코드가 없으면 하던 일을 보여요', async () => {
    const [, { frames }] = REPORT.threads;
    log(
      started(1),
      ...died(1, report({ ...REPORT, threads: [{ triggered: true, frames: frames.slice(0, 2) }] })),
      started(1),
      ...died(1, FULL),
    );
    await run();
    expect(shown).toEqual([
      `앱이 꺼졌어요. ${NO_REASON}\n  EXC_BREAKPOINT SIGTRAP\n  SwiftUI draw`,
      `앱이 꺼졌어요. ${NO_REASON}\n  ${NO_PLACES}`,
    ]);
  });

  it('함께 꺼진 다른 앱과 다른 폴더의 같은 앱은 보이지 않아요', async () => {
    log(
      asi(2, '묻기 전에 꺼진 것'),
      started(1),
      started(2),
      asi(1, '없는 줄을 읽었어요'),
      asi(2, '시험을 돌리는 앱'),
      ...died(2, FULL, '우리 앱/ShopQA-Runner'),
      ...died(1, report()),
      started(2),
      asi(2, '옆 폴더의 앱'),
      ...died(2, FULL, '우리 앱 2/Shop'),
    );
    await run();
    expect(shown).toEqual([`앱이 꺼졌어요. 없는 줄을 읽었어요\n  ${PLACE}`]);
  });

  it('같은 까닭은 자리가 남은 것만 보이고, 하나도 남지 않았으면 그렇다고 알려요', async () => {
    log(
      started(1),
      asi(1, '없는 줄을 읽었어요'),
      ...died(1, FULL),
      started(1),
      asi(1, '없는 줄을 읽었어요'),
      ...died(1, report()),
      started(1),
      asi(1, '비어 있어요'),
      ...died(1, 'success: /지워진 기록.ips'),
    );
    await run();
    expect(shown).toEqual([
      `앱이 꺼졌어요. 없는 줄을 읽었어요\n  ${PLACE}`,
      `앱이 꺼졌어요. 비어 있어요\n  ${NO_PLACES}`,
    ]);
  });
});
