import { hostedBy } from './hosted.js';

const ENV = {
  PDD_DATA: '/data',
  PDD_URL: 'https://pdd.example',
  GITHUB_CLIENT_ID: 'Iv1.example',
  GITHUB_CLIENT_SECRET: 'dummy-secret',
  PDD_ADMIN_URL: 'https://pdd.example:8443/',
  PDD_OPERATORS: '1234567, 22',
  PORT: '3000',
  ADMIN_PORT: '3001',
};

/** `change`대로 바꿔 적었을 때 고치라고 알리는 환경 변수예요. */
function wrong(change: Partial<typeof ENV>): string[] {
  const hosted = hostedBy({ ...ENV, ...change });
  const { problem } = hosted as { problem?: string };
  return [...(problem ?? '').matchAll(/^ {2}(\w+): /gm)].map(([, name]) => name);
}

describe('올려서 띄우는 서버', () => {
  it('환경 변수에 적은 대로 띄우고, 누구인지는 진짜 GitHub에 물어요', () => {
    expect(hostedBy(ENV)).toEqual({
      settings: {
        data: '/data',
        url: 'https://pdd.example',
        github: {
          id: 'Iv1.example',
          secret: 'dummy-secret',
          web: 'https://github.com',
          api: 'https://api.github.com',
          actions: 'https://token.actions.githubusercontent.com',
        },
        admin: { url: 'https://pdd.example:8443', operators: [1234567, 22] },
      },
      port: 3000,
      adminPort: 3001,
    });
  });

  it('빠진 환경 변수를 한꺼번에 알려 주고 뜨지 않아요', () => {
    expect(wrong(Object.fromEntries(Object.keys(ENV).map((name) => [name, undefined])))).toEqual(
      Object.keys(ENV),
    );
  });

  it('주소가 https가 아니면 뜨지 않아요', () => {
    for (const url of ['http://pdd.example', 'pdd.example', 'https://pdd.example/app', 'https://']) {
      expect([url, wrong({ PDD_URL: url })]).toEqual([url, ['PDD_URL']]);
      expect([url, wrong({ PDD_ADMIN_URL: url })]).toEqual([url, ['PDD_ADMIN_URL']]);
    }
  });

  it('틀리게 적은 것을 알려 주되 적은 값은 보이지 않아요', () => {
    expect(wrong({ PDD_DATA: 'data', PORT: '0', ADMIN_PORT: '70000' })).toEqual([
      'PDD_DATA',
      'PORT',
      'ADMIN_PORT',
    ]);
    // 운영자는 바뀌지 않는 숫자 id로만 정해요.
    for (const operators of ['minji', '1,,2', '1;2'])
      expect([operators, wrong({ PDD_OPERATORS: operators })]).toEqual([operators, ['PDD_OPERATORS']]);
    const pasted = { ...ENV, GITHUB_CLIENT_SECRET: 'dummy-secret\n' };
    expect(hostedBy(pasted)).toEqual({ problem: expect.not.stringContaining('dummy-secret') });
  });
});
