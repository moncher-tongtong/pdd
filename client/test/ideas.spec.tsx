import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { Idea } from '@/entities/idea';
import { view } from '../../node/test/base.js';

const IDEA: Idea = {
  id: 'a',
  label: '공유',
  body: '사진을 보내고 싶어요.',
  author: '나',
  createdAt: 1,
  stage: 'gathering',
  opinions: [{ id: 1, author: '민지', text: '친구에게만요', createdAt: 2, dropped: false }],
  participants: ['나', '민지'],
  mine: true,
  joined: true,
  summaryState: 'ready',
  actions: [],
  summary: { proposal: '사진을 친구에게 보내요.' },
};

/** 서버 대신 `before`를 내놓고, 무엇이든 보내면 `status`와 함께 `after`로 답해요. */
function serve(before: Idea[], after?: Idea, status = 200, message = ''): { sent: unknown[] } {
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') {
      sent.push([init.method, url, init.body && JSON.parse(init.body as string)]);
      return { ok: status < 400, status, json: async () => (status < 400 ? after : { message }) };
    }
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/ideas': sent.length && after ? [after, ...before.filter(({ id }) => id !== after.id)] : before,
    };
    return { ok: true, status: 200, json: async () => bodies[url] ?? [] };
  });
  return { sent };
}

const panel = async () => within(await screen.findByRole('complementary', { name: '아이디어' }));

beforeEach(() => {
  window.location.hash = '#/ideas';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'EventSource',
    class {
      close(): void {}
    },
  );
});
beforeAll(() => {
  // jsdom에는 아직 없어요.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

describe('아이디어 화면', () => {
  const FORM = { '아이디어 이름': '인쇄', 무엇을: '종이로 간직하고 싶어요.' };
  const ask = async (): Promise<HTMLInputElement> => {
    const form = within(await screen.findByRole('form', { name: '아이디어 올리기' }));
    for (const [label, value] of Object.entries(FORM)) {
      fireEvent.change(form.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
    }
    fireEvent.click(form.getByRole('button', { name: '올리기' }));
    return form.getByLabelText<HTMLInputElement>(/^아이디어 이름/);
  };

  it('적은 그대로 올리고, 서버가 받으면 양식을 닫고 목록을 다시 받아요', async () => {
    window.location.hash = '#/ideas/new';
    const { sent } = serve([IDEA], { ...IDEA, id: 'b', label: '인쇄' });
    render(<App />);
    const label = await ask();
    await screen.findByRole('article', { name: '인쇄' });
    expect(sent).toEqual([
      ['POST', 'api/ideas', { label: '인쇄', body: '종이로 간직하고 싶어요.', figma: '' }],
    ]);
    await waitFor(() => expect(screen.queryByRole('form')).toBeNull());
    expect(label.value).toBe('');
  });

  it('맵에서 고른 기능에 올리면 그 자리도 함께 보내고, 올린 것을 거기서 보여 줘요', async () => {
    window.location.hash = '#/map';
    const place = { kind: 'feature' as const, id: 'style', label: '카메라 › 필름 › 스타일' };
    const elsewhere = { ...IDEA, place: { ...place, kind: 'product' as const } };
    const { sent } = serve([elsewhere], { ...IDEA, id: 'b', label: '인쇄', stage: 'deciding', place });
    render(<App />);
    await screen.findByRole('img', { name: '맵' });
    fireEvent.click(document.querySelector('.pm [data-key="style"]')!);
    fireEvent.click(await screen.findByRole('button', { name: '아이디어 올리기' }));
    expect(screen.queryByRole('link', { name: new RegExp(`^${IDEA.label}`) })).toBeNull();
    await ask();
    const link = await screen.findByRole('link', { name: /^인쇄/ });
    expect(link.getAttribute('href')).toBe('#/ideas/b');
    expect(link.closest('li')!.textContent).toBe('인쇄확정 대기');
    expect(screen.queryByRole('form')).toBeNull();
    expect(sent).toEqual([
      [
        'POST',
        'api/ideas',
        {
          label: '인쇄',
          body: '종이로 간직하고 싶어요.',
          figma: '',
          place: { kind: 'feature', id: 'style' },
        },
      ],
    ]);
  });

  it('서버가 받지 않으면 까닭을 보여 주고 적은 것을 남겨 둬요', async () => {
    window.location.hash = '#/ideas/new';
    serve([], undefined, 400, 'Figma 주소가 아니에요.');
    render(<App />);
    const label = await ask();
    expect((await screen.findByRole('alert')).textContent).toBe('Figma 주소가 아니에요.');
    expect(label.value).toBe('인쇄');
  });

  it('누르면 양식이 열리고, 다른 아이디어를 보고 와도 적던 것이 남아 있어요', async () => {
    serve([IDEA]);
    render(<App />);
    const add = await screen.findByRole('link', { name: '아이디어 올리기' });
    expect(screen.queryByRole('form')).toBeNull();
    fireEvent.click(add);
    await screen.findByRole('form', { name: '아이디어 올리기' });
    const label = screen.getByLabelText<HTMLInputElement>(/^아이디어 이름/);
    fireEvent.change(label, { target: { value: '인쇄' } });
    fireEvent.click(await screen.findByRole('link', { name: '의견 보기' }));
    fireEvent.click((await panel()).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    expect(label.isConnected && label.value).toBe('인쇄');
  });

  it('고르면 옆에 정리한 것과 누가 적은 의견인지가 열리고, 의견을 더할 수 있어요', async () => {
    const opinions = [
      ...IDEA.opinions,
      { id: 2, author: '나', text: '좋아요', createdAt: 3, dropped: false },
    ];
    const { sent } = serve([IDEA], { ...IDEA, opinions });
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: '의견 보기' }));
    const idea = await panel();
    for (const told of ['사진을 친구에게 보내요.', '친구에게만요']) idea.getByText(told);
    fireEvent.change(idea.getByLabelText('의견'), { target: { value: '좋아요' } });
    fireEvent.click(idea.getByRole('button', { name: '의견 더하기' }));
    await idea.findByText('좋아요', { selector: '.idea-opinion' });
    expect(sent).toEqual([['POST', 'api/ideas/a/opinions', { text: '좋아요' }]]);
  });

  it('올린 사람은 PRD로 넘기지 않을 의견을 빼고, 뺀 것을 다시 넣어요', async () => {
    window.location.hash = '#/ideas/a';
    const { sent } = serve([IDEA], { ...IDEA, opinions: [{ ...IDEA.opinions[0], dropped: true }] });
    render(<App />);
    const idea = await panel();
    fireEvent.click(idea.getByRole('button', { name: '빼기' }));
    fireEvent.click(await idea.findByRole('button', { name: '다시 넣기' }));
    await waitFor(() =>
      expect(sent.map((item) => (item as unknown[]).slice(0, 2))).toEqual([
        ['DELETE', 'api/ideas/a/opinions/1'],
        ['PUT', 'api/ideas/a/opinions/1'],
      ]),
    );
  });

  it('컨펌하면 PRD로 가는 길을 보여 주고 더는 의견을 빼지 못해요', async () => {
    window.location.hash = '#/ideas/a';
    const { sent } = serve([IDEA], { ...IDEA, stage: 'drafting', confirmedBy: '나' });
    render(<App />);
    const idea = await panel();
    fireEvent.click(idea.getByRole('button', { name: '컨펌하기' }));
    const prd = await idea.findByRole('link', { name: 'PRD 보기' });
    expect(prd.getAttribute('href')).toBe('#/requests/a');
    expect(idea.queryByRole('form')).toBeNull();
    expect(idea.queryByRole('button', { name: '빼기' })).toBeNull();
    expect(sent.map((item) => (item as unknown[]).slice(0, 2))).toEqual([
      ['POST', 'api/ideas/a/confirmation'],
    ]);
  });

  it('올린 사람은 적은 것을 그 자리에서 고쳐요', async () => {
    window.location.hash = '#/ideas/a';
    const { sent } = serve([IDEA], { ...IDEA, body: '영상을 보내고 싶어요.' });
    render(<App />);
    const idea = await panel();
    fireEvent.click(idea.getByRole('button', { name: '수정' }));
    const form = within(idea.getByRole('form', { name: '아이디어 수정' }));
    const body = form.getByLabelText<HTMLTextAreaElement>(/^무엇을/);
    expect(body.value).toBe(IDEA.body);
    fireEvent.change(body, { target: { value: '영상을 보내고 싶어요.' } });
    fireEvent.click(form.getByRole('button', { name: '저장하기' }));
    await idea.findByText('영상을 보내고 싶어요.', { selector: '.req-idea' });
    expect(sent).toEqual([
      ['PUT', 'api/ideas/a', { label: '공유', body: '영상을 보내고 싶어요.', figma: '' }],
    ]);
  });

  it('지우기 전에 한 번 더 묻고, 지우면 목록으로 돌아가요', async () => {
    window.location.hash = '#/ideas/a';
    const { sent } = serve([IDEA], IDEA);
    render(<App />);
    const idea = await panel();
    fireEvent.click(idea.getByRole('button', { name: '삭제' }));
    const ask = within(screen.getByRole('dialog', { name: '삭제할까요?' }));
    fireEvent.click(ask.getByRole('button', { name: '취소' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent).toEqual([]);
    fireEvent.click(idea.getByRole('button', { name: '삭제' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(window.location.hash).toBe('#/ideas'));
    expect(sent).toEqual([['DELETE', 'api/ideas/a', undefined]]);
  });

  it('다른 사람이 올린 아이디어에는 컨펌하는 버튼 없이 참여만 하게 해요', async () => {
    window.location.hash = '#/ideas/a';
    const blocked = '민지 님만 컨펌할 수 있어요.';
    const others = { ...IDEA, mine: false, joined: false, participants: ['민지'], blocked };
    const { sent } = serve([others], { ...others, joined: true });
    render(<App />);
    const idea = await panel();
    idea.getByText(blocked);
    for (const name of ['컨펌하기', '수정', '삭제']) {
      expect(idea.queryByRole('button', { name })).toBeNull();
    }
    fireEvent.click(idea.getByRole('button', { name: '참여하기' }));
    await idea.findByRole('button', { name: '참여 그만하기' });
    expect(sent).toEqual([['PUT', 'api/ideas/a/participants/me', undefined]]);
  });

  it('정리하지 못했으면 까닭을 보여 주고 다시 정리하게 해요', async () => {
    window.location.hash = '#/ideas/a';
    const { sent } = serve([{ ...IDEA, summaryState: 'stale', problem: '로그인해요' }], IDEA);
    render(<App />);
    const idea = await panel();
    expect(idea.getByRole('alert').textContent).toBe('로그인해요');
    fireEvent.click(idea.getByRole('button', { name: '다시 정리하기' }));
    await waitFor(() => expect(idea.queryByRole('alert')).toBeNull());
    expect(sent).toEqual([['POST', 'api/ideas/a/summary', undefined]]);
  });
});
