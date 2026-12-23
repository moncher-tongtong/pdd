import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { RequestChat } from '@/entities/request-chat';
import type { Prd, RequestPrd } from '@/entities/request-prd';
import { view } from '../../node/test/base.js';

const REQUEST = { id: 'a', label: '공유', idea: '친구에게 보내요.', deployNow: false, createdAt: 1 };
const PRD: Prd = {
  rules: [{ id: 'one', text: '한 명에게 보내요.', check: 'test' }],
  screens: [],
  excluded: [],
  events: [],
  decided: [],
  asks: [],
  open: ['언제 보내나요?'],
};
const QUESTION = { author: 'agent', text: '누구에게 **먼저** 보내요?' } as const;

/** 서버 대신 `chats`를 차례로, `prds`는 무엇을 보낸 뒤부터 차례로 내놓아요. 하나가 남으면 그것을 되풀이해요. */
function serve(
  chats: (Omit<RequestChat, 'writingPrd'> & { writingPrd?: boolean })[],
  prds: RequestPrd[] = [{ state: 'new', left: [] }],
): { sent: [string, unknown][] } {
  const sent: [string, unknown][] = [];
  const next = (): RequestChat => ({
    writingPrd: false,
    ...(chats.length > 1 ? chats.shift()! : chats[0]),
  });
  const nextPrd = (): RequestPrd => {
    if (sent.length && prds.length > 1) prds.shift();
    return prds[0];
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') sent.push([url, init.body && JSON.parse(init.body as string)]);
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/requests': [REQUEST],
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/tasks': [],
      'api/requests/a/build': { state: 'none' },
      'api/notices': [],
    };
    return {
      ok: true,
      status: 200,
      json: async () => bodies[url] ?? (url === 'api/requests/a/prd' ? nextPrd() : next()),
    };
  });
  return { sent };
}

beforeEach(() => {
  window.location.hash = '#/requests/a';
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'EventSource',
    class {
      close(): void {}
    },
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  );
  Element.prototype.scrollTo = () => {};
});
afterEach(cleanup);

describe('AI와 이야기하는 패널', () => {
  it('요청을 고르면 목록 옆에 열리고, 닫거나 버튼을 다시 누르면 목록만 남아요', async () => {
    window.location.hash = '#/requests';
    serve([{ state: 'new', messages: [] }]);
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: 'AI와 이야기하기' }));
    const panel = within(await screen.findByRole('complementary', { name: 'AI와 이야기' }));
    expect(panel.getByRole('heading', { name: '공유' })).toBeTruthy();
    fireEvent.click(panel.getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    fireEvent.click(screen.getByRole('link', { name: 'AI와 이야기하기' }));
    await screen.findByRole('complementary', { name: 'AI와 이야기' });
    fireEvent.click(screen.getByRole('link', { name: 'AI와 이야기하기' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
  });

  it('이야기를 시작하면 답을 쓰는 만큼 이어서 보여 줘요', async () => {
    const { sent } = serve([
      { state: 'new', messages: [] },
      { state: 'replying', messages: [] },
      { state: 'replying', messages: [{ author: 'agent', text: '누구에게' }] },
      { state: 'ready', messages: [QUESTION] },
    ]);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '이야기 시작하기' }));
    await screen.findByText('생각하고 있어요…');
    await screen.findByText('누구에게');
    expect((await screen.findByText('먼저')).tagName).toBe('STRONG');
    expect(screen.queryByText('생각하고 있어요…')).toBeNull();
    expect(sent.map(([url]) => url)).toEqual(['api/requests/a/chat/reply']);
  });

  it('할 말을 적은 그대로 보내고 입력 칸을 비워요', async () => {
    const { sent } = serve([
      { state: 'ready', messages: [QUESTION] },
      { state: 'ready', messages: [QUESTION, { author: 'person', text: '친구요' }, QUESTION] },
    ]);
    render(<App />);
    const input = await screen.findByLabelText<HTMLTextAreaElement>('할 말');
    fireEvent.change(input, { target: { value: '친구요' } });
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    await screen.findByText('친구요', { selector: '.chat-person *' });
    expect(sent).toEqual([['api/requests/a/chat/messages', { text: '친구요' }]]);
    await waitFor(() => expect(input.value).toBe(''));
  });

  it('답을 받으면 대화에서 정한 것이 요청에 붙어요', async () => {
    const left = ['언제 보내나요?'];
    serve(
      [
        { state: 'ready', messages: [QUESTION] },
        { state: 'replying', messages: [QUESTION, { author: 'person', text: '친구요' }] },
        {
          state: 'ready',
          messages: [QUESTION, { author: 'person', text: '친구요' }, { ...QUESTION }],
          writingPrd: true,
        },
        { state: 'ready', messages: [QUESTION, { author: 'person', text: '친구요' }, { ...QUESTION }] },
      ],
      [
        { state: 'new', left: [] },
        { state: 'writing', left: [] },
        { state: 'open', left, prd: PRD },
      ],
    );
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    await screen.findByText('먼저');
    expect(card.queryByText('PRD')).toBeNull();
    fireEvent.change(screen.getByLabelText('할 말'), { target: { value: '친구요' } });
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    await screen.findByText('정한 것을 PRD에 옮겨 적고 있어요…');
    await card.findByText('정리 중');
    await waitFor(() => expect(screen.queryByText('정한 것을 PRD에 옮겨 적고 있어요…')).toBeNull());
    await card.findByText('정할 것 1개', undefined, { timeout: 2000 });
    for (const told of ['언제 보내나요?', '한 명에게 보내요.', '테스트로 확인']) card.getByText(told);
  });

  it('PRD로 옮겨 적지 못하면 까닭을 보여 주고 다시 적을 수 있어요', async () => {
    const { sent } = serve(
      [{ state: 'ready', messages: [QUESTION] }],
      [{ state: 'stopped', problem: '로그인해요', left: [] }],
    );
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe('로그인해요');
    fireEvent.click(screen.getByRole('button', { name: '다시 정리하기' }));
    await waitFor(() => expect(sent.map(([url]) => url)).toEqual(['api/requests/a/prd']));
  });

  it('답을 받다가 멈추면 까닭을 보여 주고 다시 받을 수 있어요', async () => {
    const { sent } = serve([
      { state: 'stopped', problem: '로그인해요', messages: [{ author: 'person', text: '친구요' }] },
      { state: 'ready', messages: [{ author: 'person', text: '친구요' }, QUESTION] },
    ]);
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe('로그인해요');
    fireEvent.click(screen.getByRole('button', { name: '답 다시 받기' }));
    await screen.findByText('먼저');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sent.map(([url]) => url)).toEqual(['api/requests/a/chat/reply']);
  });
});
