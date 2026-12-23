import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '@/app/App';
import type { FeatureRequest } from '@/entities/feature-request';
import { view } from '../../node/test/base.js';

/** 받은 요청을 쌓아 두고 다시 내놓는 서버를 흉내 내요. */
function serve(): { sent: unknown[] } {
  const sent: unknown[] = [];
  const requests: FeatureRequest[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const body = JSON.parse(init.body as string);
      sent.push(body);
      requests.push({ ...body, id: `r${sent.length}`, createdAt: sent.length });
    }
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/requests': [...requests],
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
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
  it('비워 둔 Figma 주소는 빼고 보내고 양식을 비워요', async () => {
    const { sent } = serve();
    render(<App />);
    await ask({ '기능 이름': ' 인쇄 ', 무엇을: '사진을 종이로 간직하고 싶어요.' });
    await screen.findByRole('article', { name: '인쇄' });
    expect(sent).toEqual([{ label: '인쇄', idea: '사진을 종이로 간직하고 싶어요.', deployNow: false }]);
    expect(screen.getByLabelText<HTMLInputElement>(/^기능 이름/).value).toBe('');
  });

  it('남긴 요청이 적은 내용 그대로 새것부터 쌓여요', async () => {
    serve();
    render(<App />);
    await ask({ '기능 이름': '인쇄', 무엇을: '하나' });
    await screen.findByRole('article', { name: '인쇄' });
    expect(screen.queryByText('즉시 배포', { selector: '.chip' })).toBeNull();
    const figma = 'https://www.figma.com/design/abc';
    fireEvent.click(screen.getByLabelText(/^즉시 배포/));
    await ask({ '기능 이름': '공유', 무엇을: '친구에게 보내요.', Figma: figma });
    const card = within(await screen.findByRole('article', { name: '공유' }));
    expect(card.getByText('친구에게 보내요.')).toBeTruthy();
    expect(card.getByText('즉시 배포')).toBeTruthy();
    expect(card.getByRole<HTMLAnchorElement>('link').href).toBe(figma);
    expect(screen.getAllByRole('article').map((item) => item.getAttribute('aria-label'))).toEqual([
      '공유',
      '인쇄',
    ]);
  });
});
