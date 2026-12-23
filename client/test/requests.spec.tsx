import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { FeatureRequest } from '@/entities/feature-request';
import { view } from '../../node/test/base.js';

const REQUEST: FeatureRequest = {
  id: 'a',
  label: '공유',
  idea: '친구에게 보내요.',
  figma: 'https://www.figma.com/design/abc',
  deployNow: true,
  createdAt: 1,
};

/** 서버 대신 요청 목록을 내놓고, 양식을 보내면 `post`로 답해요. */
function serve(post: { status: number; body: unknown }): { sent: unknown[] } {
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      sent.push(JSON.parse(init.body as string));
      return { ok: post.status < 400, status: post.status, json: async () => post.body };
    }
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/requests': [
        { ...REQUEST, id: 'b', label: '인쇄', figma: undefined, deployNow: false },
        REQUEST,
      ].slice(sent.length ? 0 : 1),
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/tasks': [],
      'api/notices': [],
      'api/requests/a/chat': { state: 'new', messages: [] },
      'api/requests/b/chat': { state: 'new', messages: [] },
      'api/requests/a/prd': { state: 'new', left: [] },
      'api/requests/b/prd': { state: 'new', left: [] },
    };
    return { ok: true, status: 200, json: async () => bodies[url] };
  });
  return { sent };
}

const ask = async (values: Record<string, string>): Promise<void> => {
  const form = within(await screen.findByRole('form', { name: '새 기능 요청' }));
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(form.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
  }
  fireEvent.click(form.getByRole('button', { name: '요청 남기기' }));
};

beforeEach(() => {
  window.location.hash = '#/requests';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'EventSource',
    class {
      close(): void {}
    },
  );
});
afterEach(cleanup);

describe('기능 요청 화면', () => {
  const FORM = { '기능 이름': '인쇄', 무엇을: '사진을 종이로 간직하고 싶어요.' };
  const label = (): string => screen.getByLabelText<HTMLInputElement>(/^기능 이름/).value;

  it('적은 그대로 보내고, 서버가 받으면 양식을 비우고 목록을 다시 받아요', async () => {
    const { sent } = serve({ status: 201, body: {} });
    render(<App />);
    fireEvent.click(await screen.findByLabelText(/^즉시 배포/));
    await ask(FORM);
    await screen.findByRole('article', { name: '인쇄' });
    expect(sent).toEqual([
      { label: '인쇄', idea: '사진을 종이로 간직하고 싶어요.', figma: '', deployNow: true },
    ]);
    expect(label()).toBe('');
  });

  it('서버가 받지 않으면 서버가 알려 준 까닭을 보여 주고 적은 것을 남겨 둬요', async () => {
    serve({ status: 400, body: { message: 'Figma 주소가 아니에요.' } });
    render(<App />);
    await ask(FORM);
    expect((await screen.findByRole('alert')).textContent).toBe('Figma 주소가 아니에요.');
    expect(label()).toBe('인쇄');
  });

  it('목록을 받지 못하면 요청이 없다고 하지 않고 까닭을 보여 줘요', async () => {
    serve({ status: 201, body: {} });
    const answer = fetch;
    vi.stubGlobal('fetch', async (url: string) =>
      url === 'api/requests'
        ? { ok: false, status: 500, json: async () => ({ message: '파일을 열지 못했어요.' }) }
        : answer(url),
    );
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe('파일을 열지 못했어요.');
    expect(screen.queryByText('아직 받은 요청이 없어요.')).toBeNull();
  });

  it('받은 요청의 Figma와 즉시 배포를 보여 줘요', async () => {
    serve({ status: 201, body: {} });
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    expect(card.getByText('친구에게 보내요.')).toBeTruthy();
    expect(card.getByText('즉시 배포')).toBeTruthy();
    expect(card.getByRole<HTMLAnchorElement>('link', { name: 'Figma 주소' }).href).toBe(REQUEST.figma);
  });
});
