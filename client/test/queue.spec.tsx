import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { Task } from '@/entities/task';
import { view } from '../../node/test/base.js';

const PRD: Task['prd'] = {
  rules: [{ id: 'one', text: '한 명에게 보내요.', check: 'test' }],
  screens: [],
  excluded: [],
  events: [],
  decided: [],
  asks: [],
  open: [],
};
const TASK: Task = {
  id: 't',
  kind: 'prd',
  topic: 'PRD 확정',
  requestId: 'a',
  prdVersion: 1,
  label: '공유',
  createdAt: 1,
  state: 'waiting',
  votes: [{ member: 'minji', name: '민지', roles: ['개발'], approve: true, createdAt: 2 }],
  needs: [
    { label: '기획', count: 1, done: 0 },
    { label: '개발', count: 1, done: 1 },
  ],
  mine: true,
  prd: PRD,
};

/** 서버 대신 `before`를 내놓고, 결정을 보내면 `after`를 내놓아요. */
function serve(before: Task[], after: Task[] = before): { sent: unknown[] } {
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') sent.push([url, JSON.parse(init.body as string)]);
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/tasks': sent.length ? after : before,
      'api/notices': [],
    };
    return { ok: true, status: 200, json: async () => bodies[url] };
  });
  return { sent };
}

const card = async () => within(await screen.findByRole('article', { name: '공유' }));

beforeEach(() => {
  window.location.hash = '#/queue';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'EventSource',
    class {
      close(): void {}
    },
  );
});
afterEach(cleanup);

describe('결정할 일 화면', () => {
  it('무엇을 보고 누가 더 결정해야 하는지 보여 주고, 확정하면 끝난 결정으로 옮겨요', async () => {
    const vote = { member: 'owner', name: '나', roles: ['기획'], approve: true, createdAt: 3 };
    const done: Task = { ...TASK, state: 'approved', needs: [], mine: false, votes: [...TASK.votes, vote] };
    const { sent } = serve([TASK], [done]);
    render(<App />);
    const waiting = await card();
    for (const told of ['기획 0/1', '개발 1/1', '민지']) waiting.getByText(told);
    await waiting.findByText('한 명에게 보내요.');
    expect(screen.getByRole('link', { name: /결정할 일\s*1/ })).toBeTruthy();
    fireEvent.click(waiting.getByRole('button', { name: '확정하기' }));
    await screen.findByRole('heading', { name: '끝난 결정' });
    expect(screen.getByText('지금 결정할 일이 없어요.')).toBeTruthy();
    expect(sent).toEqual([['api/tasks/t/votes', { approve: true }]]);
  });

  it('돌려보낼 때는 고칠 것을 적어 보내요', async () => {
    const { sent } = serve([TASK]);
    render(<App />);
    fireEvent.click((await card()).getByRole('button', { name: '돌려보내기' }));
    fireEvent.change(screen.getByLabelText('고칠 것'), { target: { value: '두 명까지요' } });
    fireEvent.click(screen.getByRole('button', { name: '고칠 것 보내기' }));
    await waitFor(() =>
      expect(sent).toEqual([['api/tasks/t/votes', { approve: false, note: '두 명까지요' }]]),
    );
  });

  it('돌려보낸 것을 AI가 고치는 동안 알리고, 고친 PRD가 올라오면 바꿔 보여 줘요', async () => {
    const returned: Task = { ...TASK, state: 'returned', needs: [], mine: false, prd: undefined };
    const fixed: Task = { ...TASK, id: 't2', prd: { ...PRD!, excluded: ['여러 명에게 보내기'] } };
    const { sent } = serve(
      [{ ...returned, doing: 'AI가 이야기를 PRD에 반영하고 있어요.' }],
      [fixed, returned],
    );
    render(<App />);
    expect(
      (await screen.findByText('AI가 이야기를 PRD에 반영하고 있어요.')).closest('[role=status]'),
    ).toBeTruthy();
    sent.push('고침');
    await screen.findByText('여러 명에게 보내기', undefined, { timeout: 4000 });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('역할에게 넘어온 물음은 추천하는 답을 고쳐서 정하거나, 까닭을 적어 돌려보내요', async () => {
    const ask = {
      id: 'price',
      topic: 'business',
      question: '돈을 받나요?',
      why: '되돌리기 어려워요.',
      suggestion: '무료요',
    };
    const { sent } = serve([{ ...TASK, kind: 'ask', topic: '비즈니스 결정', ask, votes: [] }]);
    render(<App />);
    const waiting = await card();
    for (const told of ['비즈니스 결정', '돈을 받나요?', '되돌리기 어려워요.']) waiting.getByText(told);
    const answer = waiting.getByLabelText<HTMLTextAreaElement>('정할 답');
    expect(answer.value).toBe('무료요');
    fireEvent.change(answer, { target: { value: '한 달만 무료요' } });
    fireEvent.click(waiting.getByRole('button', { name: '이대로 정하기' }));
    await waitFor(() =>
      expect(sent).toEqual([['api/tasks/t/votes', { approve: true, note: '한 달만 무료요' }]]),
    );
    fireEvent.click(waiting.getByRole('button', { name: '돌려보내기' }));
    fireEvent.change(waiting.getByLabelText('돌려보내는 까닭'), { target: { value: '작은 일이에요' } });
    fireEvent.click(waiting.getByRole('button', { name: '대화로 돌려보내기' }));
    await waitFor(() =>
      expect(sent.at(-1)).toEqual(['api/tasks/t/votes', { approve: false, note: '작은 일이에요' }]),
    );
  });

  it('내가 결정할 수 없으면 까닭을 보여 주고 누르지 못하게 해요', async () => {
    serve([{ ...TASK, mine: false, blocked: '개발 역할을 맡은 사람만 결정할 수 있어요.' }]);
    render(<App />);
    const waiting = await card();
    waiting.getByText('개발 역할을 맡은 사람만 결정할 수 있어요.');
    for (const name of ['확정하기', '돌려보내기']) {
      expect(waiting.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
    }
    expect(screen.getByRole('link', { name: '결정할 일' })).toBeTruthy();
  });
});
