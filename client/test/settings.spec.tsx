import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { Team } from '@/entities/team';
import { view } from '../../node/test/base.js';

const TEAM: Team = {
  me: 'owner',
  roles: [
    { id: 'planner', label: '기획' },
    { id: 'dev', label: '개발' },
  ],
  members: [
    { id: 'owner', name: '나', roles: ['planner'] },
    { id: 'minji', name: '민지', email: 'minji@example.com', roles: ['dev'] },
  ],
  policies: [{ kind: 'prd', needs: [{ role: 'planner', count: 1 }] }],
  ideaQuorum: 1,
};

/** 서버 대신 팀을 내놓고, 바꾸면 `answer`로 답해요. */
function serve(answer: { status: number; body: unknown }): { sent: unknown[] } {
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') {
      sent.push([init.method, url, init.body && JSON.parse(init.body as string)]);
      return { ok: answer.status < 400, status: answer.status, json: async () => answer.body };
    }
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/team': TEAM,
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/tasks': [],
      'api/notices': [],
    };
    return { ok: true, status: 200, json: async () => bodies[url] };
  });
  return { sent };
}

const section = async (name: string) => within(await screen.findByRole('region', { name }));

beforeEach(() => {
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

describe('설정 화면', () => {
  it('역할을 눌러 맡기고, 서버가 돌려준 대로 보여 줘요', async () => {
    const members = [{ ...TEAM.members[0], roles: ['planner', 'dev'] }, TEAM.members[1]];
    const { sent } = serve({ status: 200, body: { ...TEAM, members } });
    render(<App />);
    const mine = within((await section('사람')).getByRole('group', { name: '나의 역할' }));
    fireEvent.click(mine.getByRole('button', { name: '개발' }));
    await waitFor(() =>
      expect(mine.getByRole('button', { name: '개발' }).getAttribute('aria-pressed')).toBe('true'),
    );
    expect(sent).toEqual([['PUT', 'api/team/members/owner', { name: '나', roles: ['planner', 'dev'] }]]);
  });

  it('함께 결정할 역할과 사람 수를 골라요', async () => {
    const { sent } = serve({ status: 200, body: TEAM });
    render(<App />);
    fireEvent.change((await section('누가 결정하나요')).getByLabelText(/^개발/), { target: { value: '1' } });
    const needs = [
      { role: 'planner', count: 1 },
      { role: 'dev', count: 1 },
    ];
    await waitFor(() => expect(sent).toEqual([['PUT', 'api/team/policies/prd', { needs }]]));
  });

  it('아이디어를 컨펌할 참여자 수를 사람 수까지 골라요', async () => {
    const { sent } = serve({ status: 200, body: { ...TEAM, ideaQuorum: 2 } });
    render(<App />);
    const count = (await section('아이디어 컨펌')).getByLabelText<HTMLSelectElement>(/필요한 참여자/);
    expect([...count.options].map(({ text }) => text)).toEqual(['1명', '2명']);
    fireEvent.change(count, { target: { value: '2' } });
    await waitFor(() => expect(sent).toEqual([['PUT', 'api/team/idea-quorum', { count: 2 }]]));
  });

  it('서버가 받지 않으면 바꾼 자리에 까닭을 보여 줘요', async () => {
    serve({ status: 409, body: { message: '결정을 맡고 있는 역할은 지울 수 없어요.' } });
    render(<App />);
    const roles = await section('역할');
    fireEvent.click(roles.getByRole('button', { name: '기획 지우기' }));
    expect((await roles.findByRole('alert')).textContent).toBe('결정을 맡고 있는 역할은 지울 수 없어요.');
    expect(roles.getByDisplayValue('기획')).toBeTruthy();
  });

  it('서버를 띄운 사람은 지우는 버튼이 없어요', async () => {
    serve({ status: 200, body: TEAM });
    render(<App />);
    const members = await section('사람');
    expect(members.getByRole('button', { name: '민지 지우기' })).toBeTruthy();
    expect(members.queryByRole('button', { name: '나 지우기' })).toBeNull();
  });
});
