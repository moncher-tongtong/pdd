import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '@/app/App';
import { view } from '../../node/test/base.js';

const PASSWORD = '비밀번호-열두글자';

/** 계정이 있는 서버예요. 로그인하기 전에는 누구인지 말고는 내놓지 않아요. */
function serve(): void {
  let signedIn = false;
  const answer = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === 'api/session' && init?.method === 'DELETE') {
      signedIn = false;
      return answer(204, undefined);
    }
    if (url === 'api/session' && init?.method === 'POST') {
      signedIn = (JSON.parse(init.body as string) as { password: string }).password === PASSWORD;
      if (!signedIn) return answer(401, { message: '이메일이나 비밀번호가 맞지 않아요.' });
    }
    if (url === 'api/session')
      return answer(200, {
        project: 'Shop',
        ...(signedIn
          ? { state: 'signed-in', name: '민지', email: 'minji@example.com' }
          : { state: 'signed-out' }),
      });
    if (!signedIn) return answer(401, { message: '로그인해야 해요.' });
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/team': {
        me: 'minji',
        locked: '나 님만 팀을 바꿀 수 있어요.',
        roles: [],
        members: [],
        policies: [],
        ideaQuorum: 1,
        short: [],
      },
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
    };
    return answer(200, bodies[url] ?? []);
  });
}

const signIn = async (password: string): Promise<void> => {
  fireEvent.change(await screen.findByLabelText('이메일'), { target: { value: 'minji@example.com' } });
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
};

beforeEach(() => {
  serve();
  window.location.hash = '#/settings';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'EventSource',
    class {
      close(): void {}
    },
  );
});
afterEach(cleanup);

describe('로그인', () => {
  it('비밀번호가 틀리면 까닭을 알려 주고, 맞으면 화면을 열어요', async () => {
    render(<App />);
    await signIn('틀린-비밀번호');
    expect((await screen.findByRole('alert')).textContent).toBe('이메일이나 비밀번호가 맞지 않아요.');

    await signIn(PASSWORD);
    expect(await screen.findByText('나 님만 팀을 바꿀 수 있어요.')).toBeDefined();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: '사람 더하기' }).matches(':disabled')).toBe(
      true,
    );
  });

  it('로그아웃하면 받아 둔 것을 비우고 로그인 화면으로 돌아가요', async () => {
    render(<App />);
    await signIn(PASSWORD);
    fireEvent.click(await screen.findByRole('button', { name: '로그아웃' }));
    await waitFor(() => expect(screen.getByRole('heading').textContent).toBe('Shop에 로그인'));
  });
});
