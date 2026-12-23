import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { App } from '@/app/App';
import { Shell } from '@/app/Shell';
import type { Charted } from '@/entities/map';
import { useSelectionStore } from '@/features/select-on-map';
import { chart } from '../../node/src/features/product-map/product-map-view.js';
import { node, split, view } from '../../node/test/base.js';

/** 서버 없이 받은 맵만 그려요. */
const Page = (props: ComponentProps<typeof Shell>) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
    <Shell {...props} />
  </QueryClientProvider>
);

const text = (id: string): string => document.getElementById(id)!.textContent;
const click = (selector: string): void => {
  fireEvent.click(document.querySelector(selector)!);
};
const pressed = (): string =>
  document.querySelector<HTMLElement>('#fm-depth [aria-pressed="true"]')!.dataset.depth!;

const remote: Record<string, unknown> = {
  tasks: [],
  ideas: [],
  direct: [],
  notices: [],
  works: [],
  flags: { flags: [], stale: [], notes: [] },
  metrics: { events: [], notes: [] },
};

/** 서버 대신 맵을 내놓고, 새로 받았다고 알리거나 끊고 다시 잇는 길을 돌려줘요. */
function serve(charted: () => Charted): Record<'changed' | 'cut' | 'join', () => void> {
  const events: { onmessage?: () => void; onerror?: () => void; onopen?: () => void } = {};
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true,
    status: 200,
    json: async () => remote[url.split('/').at(-1)!] ?? charted(),
  }));
  vi.stubGlobal(
    'EventSource',
    class {
      set onmessage(listener: () => void) {
        events.onmessage = listener;
      }
      set onerror(listener: () => void) {
        events.onerror = listener;
      }
      set onopen(listener: () => void) {
        events.onopen = listener;
      }
      close(): void {}
    },
  );
  return {
    changed: () => events.onmessage!(),
    cut: () => events.onerror!(),
    join: () => events.onopen!(),
  };
}

beforeEach(() => {
  window.location.hash = '#/map';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => {
  cleanup();
  remote.works = [];
  useSelectionStore.setState(useSelectionStore.getInitialState());
});

describe('화면', () => {
  it('처음에는 기능을 상태별로 모아 보여 주고 누르면 맵에서 골라 보여 줘요', async () => {
    window.location.hash = '';
    const map = view();
    map.roster.find(({ features }) => features.some(({ id }) => id === 'style'))!.state = 'fail';
    render(<Page charted={{ problems: [], map }} />);
    expect(within(screen.getByRole('region', { name: '실패' })).getAllByRole('link')).toHaveLength(1);

    fireEvent.click(within(screen.getByRole('region', { name: '실패' })).getByRole('link'));
    await waitFor(() => expect(text('fm-panel')).toContain('스타일'));
  });

  it('왼쪽 메뉴는 만드는 일과 제품으로 나누고, 설정은 따로 둬요', () => {
    render(<Page charted={{ problems: [], map: view() }} />);
    const labels = (name: string): string[] =>
      within(screen.getByRole('group', { name }))
        .getAllByRole('link')
        .map((link) => link.querySelector('.side-label')!.textContent!);
    expect(labels('만드는 일')).toEqual(['아이디어', 'PRD', '결정할 일']);
    expect(labels('제품')).toEqual(['기능', '기능 맵']);
    expect(screen.getByRole('link', { name: '설정' }).closest('[role=group]')).toBeNull();
  });

  it('제품을 고르면 그 제품의 기능만 보여요', () => {
    window.location.hash = '#/products/album';
    const map = view((m) => {
      m.products.push({ id: 'album', line: 'cam', label: '앨범', problem: 'p' });
      m.features[1].product = 'album';
    });
    render(<Page charted={{ problems: [], map }} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('앨범');
    expect(within(screen.getByRole('main')).getAllByRole('link')).toHaveLength(1);
  });

  it('맵을 받아 그리고 누른 것의 정의를 보여 줘요', async () => {
    const { definition, structure } = split();
    serve(() => chart(definition, structure));
    render(<App />);
    await screen.findByRole('img', { name: '맵' });

    expect(document.title).toBe('맵');
    expect(pressed()).toBe('feature');
    expect(document.getElementById('fm-panel')!.hidden).toBe(true);
    expect(
      document.querySelector('.fm-problems')!.compareDocumentPosition(document.getElementById('fm-board')!),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    click('.pm [data-key="style"]');
    expect(document.querySelector('.pm [data-key="style"]')!.classList).toContain('picked');
    expect(text('fm-panel')).toContain('스타일');
    expect(text('fm-panel')).toContain('순서를 지켜요');

    click('#fm-inside [data-id="store"]');
    expect(text('fm-part')).toContain('저장소');

    click('.pm [data-key="web"]');
    expect(text('fm-panel')).toContain('바깥');
    expect(document.getElementById('fm-inside')).toBeNull();

    click('#fm-depth [data-depth="line"]');
    expect(document.querySelector('.pm [data-key="style"]')).toBeNull();
    expect(text('fm-panel')).toContain('바깥');
    click('.pm .pm-bond');
    expect(text('fm-panel')).toContain('흐름');
  });

  it('기능에서 쓰는 플래그의 원격 값과 이벤트의 지표를 코드의 자리와 함께 보여 줘요', () => {
    const { definition, structure } = split((model) => {
      for (const id of ['camera.dial', 'styles', 'store']) node(model, id).flags = ['dial'];
      node(model, 'develop').events = ['developed'];
    });
    structure.flags = [{ name: 'dial', key: 'dial_on', uses: [{ file: 'Camera.swift', line: 3 }] }];
    structure.events = [
      { name: 'developed', key: 'film_developed', uses: [{ file: 'Develop.swift', line: 9 }] },
    ];
    render(
      <Page
        charted={chart(definition, structure)}
        remote={{
          flags: { flags: [{ key: 'dial_on', state: 'off' }], stale: [], notes: [] },
          metrics: {
            events: [{ key: 'film_developed', metrics: [{ label: '7일 횟수', value: 12 }] }],
            notes: [],
          },
        }}
      />,
    );
    click('.pm [data-key="style"]');
    expect(text('fm-panel')).toContain('꺼짐dial_on Camera.swift:3');
    click('.pm [data-key="shoot"]');
    expect(text('fm-panel')).toContain('film_developed 7일 횟수 12 Develop.swift:9');
  });

  it('결합에서 기능으로 건너가면 그 기능이 보이는 깊이까지 펼쳐요', () => {
    render(<Page charted={{ problems: [], map: view() }} />);
    click('#fm-depth [data-depth="line"]');
    click('.pm .pm-bond');
    fireEvent.click(screen.getByRole('button', { name: '스타일' }));
    expect(pressed()).toBe('feature');
    expect(document.getElementById('fm-inside')).not.toBeNull();
  });

  it('올려 둔 것과 이어진 것만 또렷하게 보여요', () => {
    render(<Page charted={{ problems: [], map: view() }} />);
    const on = (key: string): boolean =>
      document.querySelector(`.pm [data-key="${key}"]`)!.classList.contains('on');
    fireEvent.mouseEnter(document.querySelector('.pm [data-key="web"]')!);
    expect(document.querySelector('.pm')!.classList).toContain('pm-focus');
    expect([on('web'), on('style'), on('shoot')]).toEqual([true, true, false]);
    fireEvent.mouseLeave(document.querySelector('.pm [data-key="web"]')!);
    expect(document.querySelector('.pm')!.classList).not.toContain('pm-focus');
  });

  it('둘 이상으로 갈리는 가장 얕은 깊이를 먼저 펼쳐요', () => {
    const map = view((m) => {
      m.products.push({ id: 'album', line: 'cam', label: '앨범', problem: 'p' });
      m.features[1].product = 'album';
    });
    render(<Page charted={{ problems: [], map }} />);
    expect(pressed()).toBe('product');
    expect(document.querySelector('.pm [data-key="style"]')).toBeNull();
    expect(screen.getByText('테스트 결과 없음')).toBeTruthy();
  });

  it('그릴 수 없으면 문제만 보여요', () => {
    render(<Page charted={{ problems: ['$.nodes[1].kind: 모르는 키예요'] }} />);
    expect(screen.getByText('코드와 기능 맵이 맞지 않는 곳 1개')).toBeTruthy();
    expect(screen.getByText('$.nodes[1].kind: 모르는 키예요').tagName).toBe('LI');
    expect(document.getElementById('fm-board')).toBeNull();
  });

  it('서버가 새로 받았다고 알리면 다시 받아 그리고 보던 자리를 지켜요', async () => {
    let title = '맵';
    const server = serve(() => ({ problems: [], map: view((m) => (m.title = title)) }));
    render(<App />);
    await screen.findByRole('img', { name: '맵' });
    click('.pm [data-key="style"]');

    title = '새 맵';
    server.changed();
    await screen.findByRole('img', { name: '새 맵' });
    await waitFor(() => expect(document.title).toBe('새 맵'));
    expect(text('fm-panel')).toContain('순서를 지켜요');
  });

  it('고른 것이 새 맵에서 사라졌으면 고르지 않은 것으로 봐요', async () => {
    let gone = false;
    const server = serve(() => ({
      problems: [],
      map: view((m) => {
        if (gone) m.links = m.links.filter((found) => found.to !== 'web');
        if (gone) m.nodes = m.nodes.filter((found) => found.id !== 'web');
      }),
    }));
    render(<App />);
    await screen.findByRole('img', { name: '맵' });
    click('.pm [data-key="web"]');
    expect(text('fm-panel')).toContain('바깥');

    gone = true;
    server.changed();
    await waitFor(() => expect(document.querySelector('.pm [data-key="web"]')).toBeNull());
    expect(document.getElementById('fm-panel')!.hidden).toBe(true);
  });

  it('어느 화면에서든 지금 하는 일을 보여 주고 누르면 그 자리로 가요', async () => {
    remote.works = [
      { kind: 'summary', id: 'i', label: '저장', startedAt: 1 },
      { kind: 'reply', id: 'a', label: '공유', startedAt: 1 },
      { kind: 'queued', id: 'b', label: '마감일' },
    ];
    serve(() => ({ problems: [], map: view() }));
    render(<App />);
    const group = within(await screen.findByRole('group', { name: '지금 하는 일' }));
    const links = group.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '#/ideas/i',
      '#/requests/a',
      '#/requests/b/build',
    ]);
    expect(links[1].textContent).toMatch(/^공유AI가 답하는 중 \d+분/);
    expect(links[2].textContent!.trim()).toBe('마감일구현 대기');
  });

  it('서버와 끊기면 알리고, 다시 이어지면 지워요', async () => {
    const server = serve(() => ({ problems: [], map: view() }));
    render(<App />);
    await screen.findByRole('img', { name: '맵' });
    act(server.cut);
    screen.getByText('서버와 끊겼어요. 다시 잇고 있어요');
    act(server.join);
    expect(screen.queryByText('서버와 끊겼어요. 다시 잇고 있어요')).toBeNull();
  });

  it('서버에서 받지 못하면 그렇다고 알려요', async () => {
    serve(() => ({ problems: [] }));
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 500 }));
    render(<App />);
    expect(await screen.findByText(/서버에서 기능 맵을 받지 못했어요/)).toBeTruthy();
  });

  it('밝게와 어둡게를 바꿔 볼 수 있어요', () => {
    render(<Page charted={{ problems: [], map: view() }} />);
    expect(document.documentElement.dataset.viz).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: '어둡게 보기' }));
    expect(document.documentElement.dataset.viz).toBe('dark');
    expect(screen.getByRole('button', { name: '밝게 보기' })).toBeTruthy();
  });
});
