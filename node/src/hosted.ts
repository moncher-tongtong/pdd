import { isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './prepared.js';
import { Settings } from './settings.js';

/** 누구인지는 진짜 GitHub에만 물어요. 환경 변수로도 바꾸지 못해요. */
const GITHUB = {
  web: 'https://github.com',
  api: 'https://api.github.com',
  actions: 'https://token.actions.githubusercontent.com',
};

/** 운영자 화면을 빌드한 것이에요. 이미지에서 이 묶음의 폴더 옆에 있어요. */
const ADMIN_WEB = fileURLToPath(new URL('../admin', import.meta.url));

/** `problem`은 빠졌거나 틀린 환경 변수를 모두 적은 글이에요. */
export function hostedBy(
  env: NodeJS.ProcessEnv,
): { settings: Settings; port: number; adminPort: number } | { problem: string } {
  const wrong: string[] = [];
  const read = <Value>(name: string, guide: string, as: (text: string) => Value | undefined): Value => {
    const value = as(env[name] ?? '');
    if (value === undefined) wrong.push(`  ${name}: ${guide}`);
    return value as Value;
  };
  const hosted = {
    settings: new Settings(
      read('PDD_DATA', '데이터를 둘 폴더의 절대 경로를 적어요. 예: /data', folder),
      read('PDD_URL', '앱이 접속할 https:// 주소를 적어요. 예: https://pdd.example', origin),
      {
        id: read('GITHUB_CLIENT_ID', 'GitHub App의 Client ID를 적어요.', word),
        secret: read('GITHUB_CLIENT_SECRET', 'GitHub App에서 만든 Client secret을 적어요.', word),
        ...GITHUB,
      },
      {
        url: read(
          'PDD_ADMIN_URL',
          '운영자가 여는 https:// 주소를 적어요. 예: https://admin.pdd.example',
          origin,
        ),
        operators: read(
          'PDD_OPERATORS',
          '운영자의 GitHub id 숫자를 쉼표로 나눠 적어요. 예: 1234567,2345678',
          ids,
        ),
      },
    ),
    port: read('PORT', '앱이 접속할 포트를 적어요. 예: 3000', port),
    adminPort: read('ADMIN_PORT', '운영자 화면을 열 포트를 적어요. 예: 3001', port),
  };
  if (!wrong.length) return hosted;
  return {
    problem: ['환경 변수가 없거나 틀려서 실행하지 못했어요. 고친 뒤 다시 실행해 주세요.', ...wrong].join(
      '\n',
    ),
  };
}

const folder = (text: string): string | undefined => (isAbsolute(text) ? text : undefined);

const word = (text: string): string | undefined => (/^\S+$/.test(text) ? text : undefined);

/** 브라우저가 `Origin`에 적는 모양으로 맞춰요. 경로가 붙은 주소는 받지 않아요. */
function origin(text: string): string | undefined {
  const url = URL.parse(text);
  return url?.protocol === 'https:' && url.href === `${url.origin}/` ? url.origin : undefined;
}

const ids = (text: string): number[] | undefined =>
  /^\d+(, *\d+)*$/.test(text) ? text.split(',').map(Number) : undefined;

const port = (text: string): number | undefined =>
  /^[1-9]\d*$/.test(text) && Number(text) < 65536 ? Number(text) : undefined;

if (import.meta.main) {
  const hosted = hostedBy(process.env);
  if ('problem' in hosted) {
    console.error(hosted.problem);
    process.exit(1);
  }
  const { settings, ...ports } = hosted;
  await serve(settings, { ...ports, web: ADMIN_WEB });
}
