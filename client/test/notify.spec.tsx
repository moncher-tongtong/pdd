import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '@/app/App';
import type { Notice } from '@/entities/notice';
import { view } from '../../node/test/base.js';

const TASK: Notice = { id: 't1', kind: 'task', requestId: 'a', label: '공유' };
const ANSWER: Notice = { id: 'a-2-answered', kind: 'answered', requestId: 'a', label: '공유' };

/** 서버가 지금 내놓는 알릴 일이에요. */
let notices: Notice[];
/** 브라우저가 띄운 알림이에요. */
let shown: FakeNotification[];

class FakeNotification {
  static permission: NotificationPermission;
  /** 사람이 브라우저의 물음에 고를 답이에요. */
  static answer: NotificationPermission;
  static async requestPermission(): Promise<NotificationPermission> {
    return (FakeNotification.permission = FakeNotification.answer);
  }
  onclick?: () => void;
  constructor(
    readonly title: string,
    readonly options: NotificationOptions,
  ) {
    shown.push(this);
  }
  close(): void {}
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.location.hash = '#/map';
  localStorage.clear();
  notices = [];
  shown = [];
  FakeNotification.permission = 'default';
  FakeNotification.answer = 'granted';
  vi.stubGlobal('Notification', FakeNotification);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'EventSource',
    class {
      close(): void {}
    },
  );
  vi.stubGlobal('fetch', async (url: string) => {
    const bodies: Record<string, unknown> = {
      'api/map': { problems: [], map: view() },
      'api/flags': { flags: [], stale: [], notes: [] },
      'api/metrics': { events: [], notes: [] },
      'api/notices': notices,
    };
    return { ok: true, status: 200, json: async () => bodies[url] ?? [] };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const button = () => screen.findByRole('button', { name: '알림' });
async function turnOn(): Promise<void> {
  fireEvent.click(await button());
  await waitFor(() => expect(shown).toHaveLength(1));
  shown.length = 0;
}
async function arrive(...next: Notice[]): Promise<void> {
  notices = next;
  await act(() => vi.advanceTimersByTimeAsync(3100));
}

describe('알림', () => {
  it('켜면 바로 하나를 띄우고, 새로 올라온 일을 한 번씩만 알려요', async () => {
    notices = [TASK];
    render(<App />);
    fireEvent.click(await button());
    await waitFor(() => expect(shown.map(({ title }) => title)).toEqual(['알림을 켰어요']));
    await arrive(TASK, ANSWER);
    await arrive(TASK, ANSWER);
    expect(shown.slice(1).map(({ title, options }) => [title, options.body])).toEqual([
      ['공유', 'AI가 답했어요.'],
    ]);
  });

  it('누르면 그 일을 하는 자리가 열려요', async () => {
    render(<App />);
    await turnOn();
    await arrive(TASK, ANSWER);
    shown[0].onclick!();
    expect(window.location.hash).toBe('#/queue');
    shown[1].onclick!();
    expect(window.location.hash).toBe('#/requests/a');
  });

  it('그 자리를 보고 있으면 띄우지 않고, 다른 창을 보고 있으면 띄워요', async () => {
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    window.location.hash = '#/queue';
    render(<App />);
    await turnOn();
    await arrive(TASK);
    expect(shown).toEqual([]);
    focus.mockReturnValue(false);
    await arrive({ ...TASK, id: 't2' });
    expect(shown).toHaveLength(1);
  });

  it('끄거나 브라우저가 막으면 띄우지 않아요', async () => {
    render(<App />);
    await turnOn();
    fireEvent.click(await button());
    await arrive(TASK);
    expect(shown).toEqual([]);
    FakeNotification.answer = 'denied';
    fireEvent.click(await button());
    await screen.findByText(/브라우저가 알림을 막고 있어요/);
    await arrive(TASK, ANSWER);
    expect(shown).toEqual([]);
  });
});
