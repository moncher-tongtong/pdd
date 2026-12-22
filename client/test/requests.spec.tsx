import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { FeatureRequest } from '@/entities/feature-request';
import { view } from '../../node/test/base.js';

const REQUEST: FeatureRequest = {
  id: 'abc',
  product: 'film',
  label: '공유',
  can: '사용자가 사진을 공유할 수 있어요.',
  hypothesis: 'h',
  rules: ['사진이 없으면 공유할 수 없어요.'],
  createdAt: 1,
  step: 'implement',
  status: 'running',
  reworks: 0,
};

/** 서버 대신 요청 하나를 내놓고, 화면이 보낸 것을 모아 돌려줘요. */
async function open(request: Partial<FeatureRequest>) {
  const sent: { url: string; method?: string; body?: unknown }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') {
      sent.push({ url, method: init.method, body: init.body && JSON.parse(init.body as string) });
      return { ok: true, status: 204 };
    }
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/requests': [{ ...REQUEST, ...request }],
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
    };
    return { ok: true, status: 200, json: async () => bodies[url] };
  });
  render(<App />);
  return { sent, card: within(await screen.findByRole('article', { name: '공유' })) };
}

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
  it('양식에 적은 것을 규칙마다 나눠 보내요', async () => {
    const { sent } = await open({});
    const form = within(document.querySelector<HTMLElement>('.req-form')!);
    const write = (label: RegExp, value: string): void => {
      fireEvent.change(form.getByLabelText(label), { target: { value } });
    };
    write(/^기능 이름/, '인쇄');
    write(/^할 수 있게 된 일/, '사용자가 인쇄할 수 있어요.');
    write(/^가설/, '그래서 더 간직할 거예요.');
    write(/^규칙/, '하나예요.\n\n 둘이에요. ');
    fireEvent.click(form.getByRole('button', { name: '만들기 시작' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      url: 'api/requests',
      method: 'POST',
      body: {
        product: 'film',
        label: '인쇄',
        can: '사용자가 인쇄할 수 있어요.',
        hypothesis: '그래서 더 간직할 거예요.',
        rules: ['하나예요.', '둘이에요.'],
      },
    });
  });

  it('QA를 마치면 규칙마다 확인한 화면과 맵에서 바뀌는 것을 보고 승인해요', async () => {
    const { sent, card } = await open({
      step: 'approve',
      status: 'waiting',
      verdicts: [{ passed: true, note: '버튼이 흐려요' }],
      changes: [{ kind: 'feature', sign: 'added', label: '공유' }],
    });
    expect(card.getByText('버튼이 흐려요')).toBeTruthy();
    expect(card.getByText('기능 더함')).toBeTruthy();
    fireEvent.click(card.getByRole('button', { name: '승인하고 심사에 제출' }));
    await waitFor(() => expect(sent.map(({ url }) => url)).toEqual(['api/requests/abc/approval']));
  });

  it('도는 중에는 승인할 수 없고 지우기는 두 번 눌러야 해요', async () => {
    const { sent, card } = await open({});
    expect(card.queryByRole('button', { name: '승인하고 심사에 제출' })).toBeNull();
    fireEvent.click(card.getByRole('button', { name: '요청 지우기' }));
    expect(sent).toEqual([]);
    fireEvent.click(card.getByRole('button', { name: '정말 지우기' }));
    await waitFor(() => expect(sent).toEqual([{ url: 'api/requests/abc', method: 'DELETE' }]));
  });

  it('멈추면 까닭을 보여 주고 답을 적어 다시 구현하게 해요', async () => {
    const { sent, card } = await open({ status: 'failed', reason: '어디로 공유할까요?' });
    expect(card.getByText('어디로 공유할까요?')).toBeTruthy();
    fireEvent.change(card.getByLabelText('고칠 것이나 물음의 답'), { target: { value: '메시지로요' } });
    fireEvent.click(card.getByRole('button', { name: '이대로 다시 구현' }));
    await waitFor(() =>
      expect(sent).toEqual([
        { url: 'api/requests/abc/revision', method: 'POST', body: { feedback: '메시지로요' } },
      ]),
    );
  });
});
