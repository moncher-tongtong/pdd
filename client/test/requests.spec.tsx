import { cleanup, render, screen, within } from '@testing-library/react';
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

function serve(requests: { ok: boolean; status: number; json: () => Promise<unknown> }): void {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === 'api/requests') return requests;
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/requests/a/chat': { state: 'new', messages: [], writingPrd: false },
      'api/requests/a/prd': { state: 'new', left: [] },
    };
    return { ok: true, status: 200, json: async () => bodies[url] ?? [] };
  });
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

describe('PRD 화면', () => {
  it('목록을 받지 못하면 비어 있다고 하지 않고 까닭을 보여 줘요', async () => {
    serve({ ok: false, status: 500, json: async () => ({ message: '파일을 열지 못했어요.' }) });
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe('파일을 열지 못했어요.');
    expect(screen.queryByText('아직 컨펌한 아이디어가 없어요.')).toBeNull();
  });

  it('Figma와 즉시 배포를 보여 주고, 나온 아이디어로 갈 수 있어요', async () => {
    serve({ ok: true, status: 200, json: async () => [REQUEST] });
    render(<App />);
    const card = within(await screen.findByRole('article', { name: '공유' }));
    expect(card.getByText('즉시 배포')).toBeTruthy();
    const link = (name: string): string | null => card.getByRole('link', { name }).getAttribute('href');
    expect(link('Figma 주소')).toBe(REQUEST.figma);
    expect(link('아이디어 보기')).toBe('#/ideas/a');
  });
});
