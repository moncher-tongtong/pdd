import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { text } from 'node:stream/consumers';
import { crc32 } from 'node:zlib';
import { SignJWT } from 'jose';
import { challengeOf } from '../features/sign-in/sign-in.service.js';

interface FakeUser {
  id: number;
  login: string;
  /** 프로필에 이름을 적지 않은 사람은 `null`이에요. */
  name: string | null;
}

/** 이 이름으로 처음 로그인한 사람의 GitHub id예요. 다시 띄워도 같은 사람이게 이름에서 만들어요. */
export const fakeId = (login: string): number => crc32(login);

/** Actions의 토큰에 서명하는 키예요. */
const KEYS = generateKeyPairSync('rsa', { modulusLength: 2048 });
const KEY_ID = 'fake';

const PEOPLE = { minji: '민지', harin: '하린', jimin: '지민' };

/** `audience`에 보내라고 `repository`의 CI에 내주는 토큰이에요. */
export const actionsToken = (
  issuer: string,
  audience: string,
  { repository, ref = 'refs/heads/main' }: { repository: string; ref?: string },
): Promise<string> =>
  new SignJWT({ repository, ref })
    .setProtectedHeader({ alg: 'RS256', kid: KEY_ID })
    .setIssuer(issuer)
    .setAudience(audience)
    .setExpirationTime('5m')
    .sign(KEYS.privateKey);

/**
 * 개발할 때와 테스트에서 GitHub 대신 답해요.
 *
 * 비밀번호를 묻지 않는 것 말고는 진짜와 같은 주소에서 같은 모양으로 답해서, 서버는 진짜를 부르는 코드로 로그인해요.
 */
export class FakeGitHub {
  /** GitHub에서 쓰는 이름으로 찾아요. */
  readonly users = new Map<string, FakeUser>(
    Object.entries(PEOPLE).map(([login, name]) => [login, { id: fakeId(login), login, name }]),
  );
  /** 지금까지 내준 토큰과 그 주인이에요. */
  readonly tokens = new Map<string, FakeUser>();
  readonly server = createServer((request, response) => void this.answer(request, response));
  private readonly codes = new Map<string, { user: FakeUser; asked: URLSearchParams }>();

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const { pathname, searchParams: asked } = new URL(request.url!, 'http://github');
    const json = (status: number, body: object): void => {
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    };
    switch (`${request.method} ${pathname}`) {
      case 'GET /login/oauth/authorize':
        response.setHeader('Content-Type', 'text/html; charset=utf-8').end(chooser(asked));
        return;
      case 'GET /choose':
        response.writeHead(302, { Location: this.chosen(asked) }).end();
        return;
      case 'POST /login/oauth/access_token':
        // 진짜처럼 받지 않을 때도 200으로 답해요.
        json(200, this.exchanged(new URLSearchParams(await text(request))));
        return;
      case 'GET /.well-known/jwks':
        json(200, { keys: [{ ...KEYS.publicKey.export({ format: 'jwk' }), kid: KEY_ID, alg: 'RS256' }] });
        return;
      case 'GET /actions/token':
        json(200, {
          value: await actionsToken(`http://${request.headers.host}`, asked.get('audience')!, {
            repository: asked.get('repository')!,
          }),
        });
        return;
      case 'GET /user': {
        const user = this.tokens.get(request.headers.authorization?.replace('Bearer ', '') ?? '');
        json(user ? 200 : 401, user ?? { message: 'Bad credentials' });
        return;
      }
      default:
        json(404, { message: 'Not Found' });
    }
  }

  private chosen(asked: URLSearchParams): string {
    const login = asked.get('login')!;
    const user = this.users.get(login) ?? { id: fakeId(login), login, name: null };
    this.users.set(login, user);
    const code = randomUUID();
    this.codes.set(code, { user, asked });
    return returning(asked, { code });
  }

  private exchanged(form: URLSearchParams): object {
    const code = form.get('code') ?? '';
    const given = this.codes.get(code);
    this.codes.delete(code);
    if (!form.get('client_secret')) return { error: 'incorrect_client_credentials' };
    const isSame =
      given &&
      form.get('client_id') === given.asked.get('client_id') &&
      form.get('redirect_uri') === given.asked.get('redirect_uri') &&
      challengeOf(form.get('code_verifier') ?? '') === given.asked.get('code_challenge');
    if (!isSame) return { error: 'bad_verification_code' };
    const token = randomUUID();
    this.tokens.set(token, given.user);
    return { access_token: token, token_type: 'bearer', scope: '' };
  }
}

/** 물어본 곳으로 돌려보낼 주소예요. */
function returning(asked: URLSearchParams, answer: Record<string, string>): string {
  const url = new URL(asked.get('redirect_uri')!);
  url.search = new URLSearchParams({ ...answer, state: asked.get('state')! }).toString();
  return url.href;
}

const escaped = (value: string): string =>
  value.replace(/[&<"]/g, (character) => `&#${character.charCodeAt(0)};`);

function chooser(asked: URLSearchParams): string {
  const kept = [...asked]
    .map(([name, value]) => `<input type="hidden" name="${escaped(name)}" value="${escaped(value)}">`)
    .join('');
  const people = Object.entries(PEOPLE)
    .map(([login, name]) => `<p><button name="login" value="${login}">${name} (${login})</button></p>`)
    .join('');
  return `<!doctype html>
<html lang="ko">
<meta name="viewport" content="width=device-width">
<title>가짜 GitHub</title>
<h1>가짜 GitHub</h1>
<p>개발할 때만 떠요. 누구로 로그인할지 골라요.</p>
<form action="/choose">${kept}${people}</form>
<form action="/choose">${kept}<input name="login" placeholder="다른 이름" required autocapitalize="off"> <button>로그인</button></form>
<p><a href="${escaped(returning(asked, { error: 'access_denied' }))}">취소</a></p>
</html>`;
}
