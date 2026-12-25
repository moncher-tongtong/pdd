import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { fakeId } from '../src/dev/fake-github.js';
import { secret } from '../src/features/sign-in/sign-in.service.js';
import { begun, chosen, returned, served, signedIn } from './server.js';
import type { Served } from './server.js';

const FAILED = '로그인을 마치지 못했어요. 처음부터 다시 로그인해 주세요.';

describe('GitHub으로 로그인하기', () => {
  let on: Served;
  beforeEach(async () => {
    on = await served();
  });
  afterEach(async () => {
    vi.useRealTimers();
    await on.close();
  });

  const session = (form: object): request.Test => request(on.server).post('/api/session').send(form);

  /** GitHub에 다녀온 브라우저가 앱에 넘긴 코드예요. */
  async function coded(verifier: string, login = 'minji'): Promise<string> {
    const { cookie, asked } = await begun(on, verifier);
    return (await returned(on, cookie, await chosen(asked, login))).searchParams.get('code')!;
  }

  const me = async (Cookie: string): Promise<unknown> =>
    (await request(on.server).get('/api/session').set({ Cookie }).expect(200)).body.me;

  it('앱이 시작한 로그인은 그 앱만 마칠 수 있어요', async () => {
    for (const challenge of [undefined, 'short', `${secret()}=`])
      await request(on.server).get('/sign-in/github').query({ challenge }).expect(400);
    const verifier = secret();
    const code = await coded(verifier);
    expect((await session({ code, verifier: secret() }).expect(403)).body.message).toBe(FAILED);
    // 남의 앱이 한 번 맞춰 본 코드는 버려요.
    await session({ code, verifier }).expect(403);
    const { body } = await session({ code: await coded(verifier), verifier }).expect(201);
    expect(body).toEqual({ me: { id: on.person, name: '민지', login: 'minji' } });
  });

  it('로그인 코드는 한 번만, 2분 안에만 써요', async () => {
    const verifier = secret();
    const [used, late] = [await coded(verifier), await coded(verifier)];
    await session({ code: used, verifier }).expect(201);
    await session({ code: used, verifier }).expect(403);
    vi.useFakeTimers({ now: Date.now() + 121_000, toFake: ['Date'] });
    await session({ code: late, verifier }).expect(403);
  });

  it('다른 곳에서 시작한 콜백은 받지 않아요', async () => {
    const [mine, other] = [await begun(on, secret()), await begun(on, secret())];
    const callback = await chosen(other.asked, 'minji');
    const [stateless, blank] = [new URL(callback), new URL(callback)];
    stateless.searchParams.delete('state');
    blank.searchParams.set('state', '');
    for (const [cookie, url] of [
      [mine.cookie, callback],
      ['', callback],
      // 둘 다 없거나 비어 있어서 서로 같은 것도 시작한 적이 없는 로그인이에요.
      ['', stateless],
      ['pdd_sign_in=', blank],
    ] as const) {
      const back = await returned(on, cookie, url);
      expect(back.searchParams.get('code')).toBeNull();
      expect(back.searchParams.get('problem')).toBe(
        '로그인을 시작한 브라우저가 아니거나 시간이 너무 지났어요. 앱에서 다시 로그인해 주세요.',
      );
    }
    expect(on.gitHub.tokens.size).toBe(0);
  });

  it('GitHub에 PKCE의 방식을 알리고, 로그아웃한 뒤에도 늘 계정을 고르게 해요', async () => {
    const { asked } = await begun(on, secret());
    expect(Object.fromEntries(asked.searchParams)).toMatchObject({
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
  });

  it('GitHub에서 그만두면 취소했다고 앱에 알려요', async () => {
    const { cookie, asked } = await begun(on, secret());
    const page = await (await fetch(asked)).text();
    const cancel = /<a href="([^"]+)">취소/.exec(page)![1].replaceAll('&#38;', '&');
    const back = await returned(on, cookie, new URL(cancel));
    expect(back.href).toMatch(/^pdd:\/\/signed-in\?problem=[%\w.]+$/);
    expect(back.searchParams.get('problem')).toBe('GitHub 로그인을 취소했어요.');
  });

  it('GitHub이 코드를 받지 않거나 답하지 않으면 까닭을 남기고 다시 하라고 알려요', async () => {
    const told = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    const { cookie, asked } = await begun(on, secret());
    const callback = await chosen(asked, 'minji');
    const problem = 'GitHub 계정을 확인하지 못했어요. 잠시 뒤에 다시 로그인해 주세요.';
    const wrong = new URL(callback);
    wrong.searchParams.set('code', 'wrong');
    expect((await returned(on, cookie, wrong)).searchParams.get('problem')).toBe(problem);
    on.gitHub.server.close();
    on.gitHub.server.closeAllConnections();
    expect((await returned(on, cookie, callback)).searchParams.get('problem')).toBe(problem);
    expect(told.mock.calls.map(([error]) => (error as Error).message)).toEqual([
      'GitHub이 로그인 코드를 거부했어요: bad_verification_code',
      'fetch failed',
    ]);
    told.mockRestore();
  });

  it('GitHub의 이름이 바뀌어도 같은 사람이고, 앱에서 바꾼 이름은 그대로예요', async () => {
    const Cookie = await signedIn(on, 'minji');
    await request(on.server).put('/api/account').set({ Cookie }).send({ name: ' 민 ' }).expect(200);
    on.gitHub.users.set('minji-kim', { id: fakeId('minji'), login: 'minji-kim', name: '김민지' });
    expect(await me(await signedIn(on, 'minji-kim'))).toEqual({
      id: on.person,
      name: '민',
      login: 'minji-kim',
    });
    on.gitHub.users.set('minji', { id: 7, login: 'minji', name: null });
    const { id } = (await me(await signedIn(on, 'minji'))) as { id: string };
    expect(id).not.toBe(on.person);
  });

  it('받은 토큰은 어디에도 남지 않아요', async () => {
    const { cookie, asked } = await begun(on, secret());
    const back = await returned(on, cookie, await chosen(asked, 'minji'));
    await signedIn(on, 'jimin');
    const files = readdirSync(on.settings.data, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map(({ parentPath, name }) => readFileSync(join(parentPath, name)));
    expect(files.some((file) => file.includes('minji'))).toBe(true);
    const tokens = [...on.gitHub.tokens.keys()];
    expect(tokens).toHaveLength(2);
    for (const token of tokens) {
      expect(files.some((file) => file.includes(token))).toBe(false);
      expect(back.href).not.toContain(token);
    }
  });

  it('쿠키는 스크립트가 읽지 못하고, 로그인하는 쿠키는 콜백에만 실려요', async () => {
    const flags = async (server: Served, Host: string): Promise<string[]> => {
      on = server;
      const start = request(server.server).get('/sign-in/github').query({ challenge: secret() });
      const begin = (await start.set({ Host }).expect(302)).get('Set-Cookie')!;
      const verifier = secret();
      const { cookie, asked } = await begun(server, verifier);
      const code = (await returned(server, cookie, await chosen(asked, 'minji'))).searchParams.get('code');
      const kept = await session({ code, verifier }).set({ Host }).expect(201);
      return [...begin, ...kept.get('Set-Cookie')!].map((cookie) =>
        cookie.replace(/=[^;]+/, '').replace(/ Expires=[^;]+;/, ''),
      );
    };
    expect(await flags(on, '127.0.0.1')).toEqual([
      'pdd_sign_in; Max-Age=600; Path=/sign-in; HttpOnly; SameSite=Lax',
      'pdd_session; Max-Age=7776000; Path=/; HttpOnly; SameSite=Strict',
    ]);
    await on.close();
    expect(await flags(await served({ url: 'https://pdd.example' }), 'pdd.example')).toEqual([
      'pdd_sign_in; Max-Age=600; Path=/sign-in; HttpOnly; Secure; SameSite=Lax',
      'pdd_session; Max-Age=7776000; Path=/; HttpOnly; Secure; SameSite=Strict',
    ]);
  });

  it('GitHub에서 돌아오거나 로그아웃하면 그 쿠키를 지워요', async () => {
    const { cookie, asked } = await begun(on, secret());
    const { pathname, search } = await chosen(asked, 'minji');
    const back = await request(on.server).get(`${pathname}${search}`).set({ Cookie: cookie }).expect(302);
    const Cookie = await signedIn(on, 'minji');
    const left = await request(on.server).delete('/api/session').set({ Cookie }).expect(204);
    const gone = 'Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly';
    expect(back.get('Set-Cookie')).toEqual([`pdd_sign_in=; Path=/sign-in; ${gone}; SameSite=Lax`]);
    expect(left.get('Set-Cookie')).toEqual([`pdd_session=; Path=/; ${gone}; SameSite=Strict`]);
  });
});
