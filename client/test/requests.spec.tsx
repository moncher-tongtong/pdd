import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { DirectWork, FeatureRequest } from '@/entities/feature-request';
import type { Idea } from '@/entities/idea';
import { view } from '../../node/test/base.js';

const REQUEST: FeatureRequest = {
  id: 'a',
  label: '공유',
  idea: '친구에게 보내요.',
  figma: 'https://www.figma.com/design/abc',
  deployNow: true,
  direct: false,
  author: 'owner',
  participants: ['owner'],
  createdAt: 1,
};

const IDEA: Idea = {
  id: 'a',
  label: '공유',
  body: '친구에게 보내고 싶어요.',
  author: '나',
  createdAt: 1,
  stage: 'drafting',
  opinions: [],
  participants: ['나'],
  mine: true,
  joined: true,
  summaryState: 'ready',
  actions: [],
};

const WORK: DirectWork = {
  id: 'a',
  label: '공유',
  mine: true,
  joined: true,
  stage: 'drafting',
  participants: ['나'],
};

const STEPS = [
  { at: 1, kind: 'stage', text: 'PRD를 보고 만들게 해요.' },
  { at: 2, kind: 'edit', text: 'App/Home.swift', detail: '+ 새 줄' },
  { at: 3, kind: 'failed', text: '테스트가 실패했어요' },
];

const CHANGES = [
  { path: 'App/New.swift', was: 'App/Old.swift', kind: 'renamed', added: 0, removed: 0, patch: '' },
  { path: 'App/Home.swift', kind: 'modified', added: 1, removed: 1, patch: '@@ -1 +1 @@\n-옛 줄\n+새 줄' },
];

const WORKING = { doing: { kind: 'say', text: '테스트를 써요.' }, startedAt: 1, cancelable: true };
const PRD = {
  rules: [
    { id: 'one', text: '한 명에게 보내요.', check: 'test' },
    { id: 'near', text: '버튼이 사진 옆에 보여요.', check: 'screen' },
  ],
  screens: [],
  excluded: [],
  events: [],
  uncounted: '겪는 것은 그대로예요.',
  decided: [],
  asks: [],
  open: [],
};

/** 서버에 들어 있는 구현이에요. 보내면 만드는 중이 돼요. */
let build: object;
let posted: string[];
/** 지금 PRD를 지울 수 없는 까닭이에요. */
let kept: string | undefined;
let removed: boolean;
let tasks: object[];
/** 바로 시작한 작업의 참여자예요. */
let works: DirectWork[];
/** 바로 시작하려고 보낸 작업이에요. */
let started: unknown;
/** 고쳐서 보낸 PRD예요. */
let edited: unknown;

function serve(requests: { ok: boolean; status: number; json: () => Promise<unknown> }): void {
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === 'api/requests/direct' && init?.method === 'POST') {
      started = JSON.parse(init.body as string);
      return { ok: true, status: 201, json: async () => works[0] };
    }
    if (url === 'api/requests/direct/a/participants/me') {
      works = [{ ...works[0], joined: init?.method === 'PUT' }];
      return { ok: true, status: 200, json: async () => works[0] };
    }
    if (url === 'api/requests') return requests;
    if (init?.method === 'POST') {
      posted.push(url);
      build = { ...WORKING, state: url.endsWith('merge') ? 'merging' : 'building' };
    }
    if (init?.method === 'PUT') {
      edited = JSON.parse(init.body as string);
      const prd = { ...PRD, excluded: ['영상'] };
      return {
        ok: true,
        status: 200,
        json: async () => ({ state: 'settled', left: [], waiting: [], prd, version: 4 }),
      };
    }
    if (url === 'api/requests/a') {
      removed = true;
      return { ok: true, status: 204 };
    }
    if (init?.method === 'DELETE')
      build = { ...WORKING, state: 'canceling', cancelingMerge: true, cancelable: false };
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/ideas': [IDEA],
      'api/requests/direct': works,
      'api/tasks': tasks,
      'api/requests/a/chat': { state: 'new', messages: [] },
      'api/requests/a/prd': { state: 'settled', left: [], waiting: [], prd: PRD, version: 3 },
      'api/requests/a/build': { ...build, kept },
      'api/requests/a/build/steps': STEPS,
      'api/requests/a/build/changes': CHANGES,
    };
    return { ok: true, status: 200, json: async () => bodies[url] ?? [] };
  });
}

beforeEach(() => {
  window.location.hash = '#/requests';
  build = { state: 'none' };
  posted = [];
  works = [];
  tasks = [];
  kept = undefined;
  removed = false;
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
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
beforeAll(() => {
  // jsdom에는 아직 없어요.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

describe('PRD 화면', () => {
  it('목록을 받지 못하면 비어 있다고 하지 않고 까닭을 보여 줘요', async () => {
    serve({ ok: false, status: 500, json: async () => ({ message: '파일을 열지 못했어요.' }) });
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe('파일을 열지 못했어요.');
    expect(screen.queryByText('아직 PRD가 없어요.')).toBeNull();
  });

  it('Figma와 즉시 배포를 보여 주고, 나온 아이디어로 갈 수 있어요', async () => {
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    expect(card.getByText('즉시 배포')).toBeTruthy();
    const link = (name: string): string | null => card.getByRole('link', { name }).getAttribute('href');
    expect(link('Figma 주소')).toBe(REQUEST.figma);
    expect(link('아이디어 보기')).toBe('#/ideas/a');
    expect(card.queryByRole('button', { name: '만들기' })).toBeNull();
  });

  it('아이디어 없이 작업을 바로 시작하면 옆에 대화가 열리고, 돌아갈 아이디어는 없어요', async () => {
    started = undefined;
    works = [WORK];
    const list = async () => (removed || !started ? [] : [{ ...REQUEST, direct: true }]);
    serve({ ok: true, status: 200, json: list });
    render(<App />);
    window.location.hash = (await screen.findByRole('link', { name: '작업 바로 시작' })).getAttribute(
      'href',
    )!;
    const form = within(await screen.findByRole('form', { name: '작업 바로 시작' }));
    fireEvent.change(form.getByLabelText('작업 이름'), { target: { value: '공유' } });
    fireEvent.change(form.getByLabelText(/^무엇을 할까요/), { target: { value: '보내요.' } });
    fireEvent.click(form.getByRole('button', { name: '시작하기' }));
    await screen.findByRole('complementary', { name: 'AI와 이야기' });
    expect(started).toEqual({ label: '공유', body: '보내요.', figma: '' });
    const card = within(await screen.findByRole('article', { name: '공유' }));
    expect(card.queryByRole('link', { name: '아이디어 보기' })).toBeNull();
    fireEvent.click(await card.findByRole('button', { name: '삭제' }));
    const ask = within(screen.getByRole('dialog', { name: '삭제할까요?' }));
    expect(ask.queryByText(/아이디어와 의견은 남아서/)).toBeNull();
    fireEvent.click(ask.getByRole('button', { name: '삭제' }));
    await vi.waitFor(() => expect(window.location.hash).toBe('#/requests'));
  });

  it('맵에서 고른 기능에도 작업을 시작하고, 시작한 것을 거기서 보여 줘요', async () => {
    window.location.hash = '#/map';
    const place = { kind: 'feature' as const, id: 'style', label: '카메라 › 필름 › 스타일' };
    works = [
      { ...WORK, place, stage: 'deciding' },
      { ...WORK, id: 'b', label: '인쇄' },
    ];
    serve({ ok: true, status: 200, json: async () => [] });
    render(<App />);
    await screen.findByRole('img', { name: '맵' });
    fireEvent.click(document.querySelector('.pm [data-key="style"]')!);
    const link = await screen.findByRole('link', { name: /^공유/ });
    expect([link.getAttribute('href'), link.textContent]).toEqual(['#/requests/a', '공유확정 대기']);
    expect(screen.queryByRole('link', { name: /^인쇄/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '작업 바로 시작' }));
    const form = within(screen.getByRole('form', { name: '작업 바로 시작' }));
    fireEvent.change(form.getByLabelText('작업 이름'), { target: { value: '색' } });
    fireEvent.change(form.getByLabelText(/^무엇을 할까요/), { target: { value: '바꿔요.' } });
    fireEvent.click(form.getByRole('button', { name: '시작하기' }));
    await vi.waitFor(() => expect(window.location.hash).toBe('#/requests/a'));
    expect(started).toMatchObject({ label: '색', place: { kind: 'feature', id: 'style' } });
  });

  it('다른 사람이 바로 시작한 작업은 확정하기 전까지 참여하거나 그만둬요', async () => {
    works = [{ ...WORK, mine: false, joined: false, participants: ['민지'] }];
    serve({ ok: true, status: 200, json: async () => [{ ...REQUEST, direct: true }] });
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    fireEvent.click(await card.findByRole('button', { name: '참여하기' }));
    await card.findByRole('button', { name: '참여 그만하기' });
    expect(card.getByText('참여 1명').title).toBe('민지');
  });

  it('PRD를 지우기 전에 무엇이 사라지는지 묻고, 지우면 아이디어로 돌아가요', async () => {
    serve({ ok: true, status: 200, json: async () => (removed ? [] : [REQUEST]) });
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    fireEvent.click(await card.findByRole('button', { name: '삭제' }));
    const ask = within(screen.getByRole('dialog', { name: '삭제할까요?' }));
    ask.getByText(/아이디어와 의견은 남아서/);
    fireEvent.click(ask.getByRole('button', { name: '삭제' }));
    await vi.waitFor(() => expect(window.location.hash).toBe('#/ideas/a'));
    expect(removed).toBe(true);
  });

  it('PRD를 그 자리에서 고치고, 저장하면 고친 PRD를 펼쳐 보여 줘요', async () => {
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    fireEvent.click(await card.findByRole('button', { name: '수정' }));
    const form = within(card.getByRole('form', { name: 'PRD 수정' }));
    fireEvent.click(form.getAllByRole('button', { name: '규칙 빼기' })[0]);
    fireEvent.click(form.getByRole('button', { name: '규칙 더하기' }));
    fireEvent.change(form.getAllByLabelText('규칙')[1], { target: { value: '하루에 한 번만 보내요.' } });
    fireEvent.change(form.getByLabelText('이번에 하지 않는 것'), { target: { value: '영상\n' } });
    fireEvent.click(form.getByRole('button', { name: '저장하기' }));
    await card.findByText('영상');
    card.getByText('겪는 것은 그대로예요.');
    expect(card.queryByRole('form')).toBeNull();
    expect(edited).toMatchObject({
      version: 3,
      rules: [
        { id: 'near', text: '버튼이 사진 옆에 보여요.', check: 'screen' },
        { id: '', text: '하루에 한 번만 보내요.', check: 'test' },
      ],
      excluded: ['영상', ''],
      uncounted: '겪는 것은 그대로예요.',
      screens: [],
    });
  });

  it('지울 수 없는 PRD는 누르지 못하고 까닭을 알려요', async () => {
    kept = '이미 main에 합친 기능이라 지울 수 없어요.';
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const button = await screen.findByRole<HTMLButtonElement>('button', { name: '삭제' });
    expect([button.disabled, button.title]).toEqual([true, kept]);
  });

  it('구현이 멈추면 까닭을 보여 주고, 이어서 만들게 해요', async () => {
    build = { state: 'stopped', problem: '테스트가 실패했어요' };
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const made = within(await screen.findByRole('article', { name: '공유' }));
    expect((await made.findByRole('alert')).textContent).toBe('테스트가 실패했어요');
    fireEvent.click(made.getByRole('button', { name: '이어서 만들기' }));
    expect((await made.findByRole('status')).textContent).toMatch(/^테스트를 써요\.\d+분 \d+초$/);
    expect(made.getByText('구현 중')).toBeTruthy();
    expect(made.queryByRole('button', { name: '이어서 만들기' })).toBeNull();
  });

  it('구현하다 막혀서 물었으면 PRD 확정이 아니라 답을 기다린다고 보여 줘요', async () => {
    build = { state: 'asking', problem: '결정할 일에서 답을 기다려요: 몇 번이요?' };
    tasks = [{ id: 't', kind: 'ask', requestId: 'a', state: 'waiting' }];
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const made = within(await screen.findByRole('article', { name: '공유' }));
    await made.findByText('답 기다림');
    expect(made.getByRole('status').textContent).toContain('몇 번이요?');
    expect(made.queryByText('확정 대기')).toBeNull();
  });

  it('과정을 열면 한 일과 막힌 것을 차례로 보여 주고, 고친 내용도 펼쳐 봐요', async () => {
    build = { state: 'building' };
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const link = await screen.findByRole('link', { name: '과정 보기' });
    window.location.hash = link.getAttribute('href')!;
    const panel = within(await screen.findByRole('complementary', { name: '구현 과정' }));
    await panel.findByText('PRD를 보고 만들게 해요.');
    expect(panel.getByLabelText('막힘').nextSibling?.textContent).toBe('테스트가 실패했어요');
    expect(panel.getByText('+ 새 줄').closest('details')?.textContent).toContain('App/Home.swift');
    expect(screen.queryByRole('complementary', { name: 'AI와 이야기' })).toBeNull();
    fireEvent.click(panel.getByRole('button', { name: '닫기' }));
    expect(window.location.hash).toBe('#/requests');
  });

  it('합친 뒤에도 바뀐 파일을 볼 수 있고, 연 버튼을 다시 누르면 닫혀요', async () => {
    build = { state: 'merged' };
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const follow = async (name: string): Promise<void> => {
      window.location.hash = (await screen.findByRole('link', { name })).getAttribute('href')!;
    };
    await follow('변경 보기');
    const panel = within(await screen.findByRole('complementary', { name: '바뀐 파일' }));
    expect(await panel.findByText('App/Old.swift → App/New.swift')).toBeTruthy();
    expect(panel.getByText('+새 줄').closest('details')?.textContent).toContain('App/Home.swift');
    await follow('변경 보기');
    await vi.waitFor(() => expect(screen.queryByRole('complementary', { name: '바뀐 파일' })).toBeNull());
    expect(window.location.hash).toBe('#/requests');
  });

  it('저절로 합치지 못했으면 까닭과 브랜치를 알리고, 보고 나서 합치게 해요', async () => {
    const toSee = ['버튼이 사진 옆에 보여요.'];
    build = { state: 'built', held: '화면으로 확인할 규칙이 남아 있어요.', branch: 'request/a', toSee };
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const made = within(await screen.findByRole('article', { name: '공유' }));
    const told = await made.findByText(/화면으로 확인할 규칙이 남아 있어요/);
    expect(told.textContent).toContain('request/a');
    fireEvent.click(made.getByRole('button', { name: 'main에 합치기' }));
    const asked = within(screen.getByRole('dialog', { name: 'main에 합칠까요?' }));
    await asked.findByText('버튼이 사진 옆에 보여요.');
    fireEvent.click(asked.getByRole('button', { name: '취소' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(posted).toEqual([]);

    fireEvent.click(made.getByRole('button', { name: 'main에 합치기' }));
    fireEvent.click(screen.getByRole('button', { name: '합치기' }));
    fireEvent.click(await made.findByRole('button', { name: '합치기 취소' }));
    const canceling = await made.findByRole<HTMLButtonElement>('button', { name: '취소하는 중' });
    expect(canceling.disabled).toBe(true);
    made.getByRole('link', { name: '변경 보기' });
    expect(posted).toEqual(['api/requests/a/build/merge']);
  });
});
