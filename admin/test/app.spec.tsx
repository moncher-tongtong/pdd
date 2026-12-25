import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type {
  AdminOrganizationDto,
  AdminPersonDto,
  AdminSwitchDto,
  AuditDto,
  OrganizationDeletionFormDto,
  OrganizationSwitchFormDto,
  PersonDeletionFormDto,
  SuspensionFormDto,
  SwitchId,
} from '../src/api/admin';
import { App } from '../src/App';

const ORCHARD: AdminOrganizationDto = {
  id: 'orchard',
  name: '과수원',
  createdAt: 0,
  workspaces: 2,
  projects: 5,
  people: 3,
  managers: ['minji', 'harin'],
  lastUsedAt: 0,
};
const HARBOR: AdminOrganizationDto = {
  ...ORCHARD,
  id: 'harbor',
  name: '항구',
  managers: ['jimin'],
  suspended: { at: 0, reason: '요금을 내지 않았어요' },
};
/** 과수원과 이름이 같은 다른 조직이에요. */
const TWIN: AdminOrganizationDto = { ...ORCHARD, id: 'twin', managers: ['taeo'] };
const JIMIN: AdminPersonDto = {
  id: 'jimin',
  login: 'jimin-gh',
  name: '지민',
  createdAt: 0,
  organizations: [{ id: 'harbor', name: '항구' }],
  suspended: { at: 0, reason: '광고를 올렸어요' },
};
const BUILD: AdminSwitchDto = {
  id: 'build',
  label: 'AI 구현',
  guide: '확정한 PRD를 AI가 앱으로 만들어요.',
  isOn: true,
  overrides: [],
};

const NO_REASON = '$.reason: 꼭 적어야 해요';
const STILL_SEATED =
  '아직 조직에 있는 사람이에요. 조직의 관리자에게 내보내 달라고 하거나 혼자 관리하던 조직이면 조직부터 지워 주세요: 항구';

/** 운영자 서버가 들고 있는 것이에요. */
let on: {
  isSignedIn: boolean;
  organizations: AdminOrganizationDto[];
  people: AdminPersonDto[];
  switches: AdminSwitchDto[];
  audits: AuditDto[];
};

interface Answer {
  status: number;
  body?: unknown;
}

/** 받은 대로 바꾸고, 진짜 서버가 하는 말로 거절해요. */
function answered(method: string, path: string, form: unknown): Answer {
  if (!on.isSignedIn) return { status: 401, body: { message: '운영자로 로그인해야 해요.' } };
  const [, , kind, id, , inside] = path.split('/');
  const organization = on.organizations.find((each) => each.id === id);
  if (form && !(form as SuspensionFormDto).reason.trim())
    return { status: 400, body: { message: [NO_REASON] } };
  switch (`${method} /api/${kind}`) {
    case 'GET /api/operator':
      return { status: 200, body: { login: 'operator' } };
    case 'DELETE /api/operator':
      on.isSignedIn = false;
      return { status: 204 };
    case 'GET /api/organizations':
      return { status: 200, body: on.organizations };
    case 'GET /api/people':
      return { status: 200, body: on.people };
    case 'GET /api/switches':
      return { status: 200, body: on.switches };
    case 'GET /api/audit':
      return { status: 200, body: on.audits };
    case 'PUT /api/organizations': {
      const { suspended, reason } = form as SuspensionFormDto;
      const changed = { ...organization!, suspended: suspended ? { at: 0, reason } : undefined };
      on.organizations = on.organizations.map((each) => (each.id === id ? changed : each));
      const action = suspended ? 'organization.suspend' : 'organization.restore';
      on.audits.push({ id: 0, at: 0, operator: 'operator', action, target: id, label: changed.name, reason });
      return { status: 200, body: changed };
    }
    case 'POST /api/organizations': {
      const { name } = form as OrganizationDeletionFormDto;
      if (name !== organization!.name)
        return { status: 400, body: { message: '입력한 이름이 조직의 이름과 달라요.' } };
      on.organizations = on.organizations.filter((each) => each.id !== id);
      return { status: 204 };
    }
    case 'PUT /api/people': {
      const { suspended, reason } = form as SuspensionFormDto;
      const person = on.people.find((each) => each.id === id)!;
      const changed = { ...person, suspended: suspended ? { at: 0, reason } : undefined };
      on.people = on.people.map((each) => (each.id === id ? changed : each));
      return { status: 200, body: changed };
    }
    case 'POST /api/people': {
      const { login } = form as PersonDeletionFormDto;
      if (login !== JIMIN.login)
        return { status: 400, body: { message: '입력한 아이디가 이 사람의 GitHub 아이디와 달라요.' } };
      return { status: 409, body: { message: STILL_SEATED } };
    }
    case 'PUT /api/switches': {
      const { isOn, reason } = form as OrganizationSwitchFormDto;
      const before = on.switches.find((each) => each.id === id)!;
      const where = on.organizations.find((each) => each.id === inside);
      if (inside && !where) return { status: 404, body: { message: '조직을 찾을 수 없어요.' } };
      const kept = before.overrides.filter(({ organization: { id: there } }) => there !== inside);
      const changed = !where
        ? { ...before, isOn: isOn! }
        : { ...before, overrides: isOn === null ? kept : [...kept, { organization: where, isOn }] };
      on.switches = on.switches.map((each) => (each.id === id ? changed : each));
      const set = isOn === null ? '전체 설정 따르기' : ['끔', '켬'][Number(isOn)];
      const label = `${before.label} · ${where?.name ?? '전체 조직'} · ${set}`;
      const target = inside ?? id;
      on.audits.push({ id: 0, at: 0, operator: 'operator', action: 'switch.set', target, label, reason });
      return { status: 200, body: changed };
    }
    default:
      throw new Error(`${method} ${path}`);
  }
}

beforeAll(() => {
  // jsdom에는 아직 없어요.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
beforeEach(() => {
  on = {
    isSignedIn: true,
    organizations: [ORCHARD, HARBOR],
    people: [JIMIN],
    switches: [BUILD],
    audits: [],
  };
  window.location.hash = '';
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const { status, body } = answered(
      init.method!,
      url,
      init.body && (JSON.parse(init.body as string) as unknown),
    );
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  });
});
afterEach(cleanup);

const rowOf = async (name: string) => within((await screen.findByRole('cell', { name })).closest('tr')!);

/** 버튼을 눌러 묻는 창을 열어요. */
async function asked(button: string) {
  fireEvent.click(await screen.findByRole('button', { name: button }));
  return within(screen.getByRole('dialog'));
}

/** 기능 하나를 누구에게 켰는지와, 그 옆의 버튼이에요. */
const settings = async (feature: string): Promise<(string | null)[]> =>
  within(await screen.findByRole('region', { name: feature }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);

type Dialog = Awaited<ReturnType<typeof asked>>;

function type(dialog: Dialog, label: RegExp, value: string): void {
  fireEvent.change(dialog.getByLabelText(label), { target: { value } });
}

const press = (dialog: Dialog, name: string): void => {
  fireEvent.click(dialog.getByRole('button', { name }));
};

/** jsdom에는 Escape도 없어요. Chrome과 Safari가 닫아도 되는지 보는 것을 차례로 봐요. */
function closesByEscape(): boolean[] {
  const dialog = screen.getByRole('dialog');
  return [
    dialog.getAttribute('closedby') !== 'none',
    fireEvent(dialog, new Event('cancel', { cancelable: true })),
  ];
}

const closed = (): Promise<void> => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('운영자 화면', () => {
  it('운영자가 아니면 볼 수 없다고 알려요', async () => {
    on.isSignedIn = false;
    window.location.hash = '#/refused';
    render(<App />);
    expect(screen.getByRole('heading').textContent).toBe('운영자가 아닌 계정이에요');
    expect(screen.getByRole('link').getAttribute('href')).toBe('/sign-in/github');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('로그인하지 않았거나 보는 사이에 로그인이 끝나면 로그인하게 해요', async () => {
    const asksToSignIn = async (): Promise<void> => {
      const link = await screen.findByRole('link', { name: 'GitHub으로 로그인' });
      expect(link.getAttribute('href')).toBe('/sign-in/github');
      expect(screen.queryByRole('navigation')).toBeNull();
    };
    on.isSignedIn = false;
    render(<App />);
    await asksToSignIn();

    cleanup();
    on.isSignedIn = true;
    render(<App />);
    await screen.findByRole('cell', { name: '과수원' });
    on.isSignedIn = false;
    window.location.hash = '#/people';
    await asksToSignIn();
  });

  it('로그아웃하면 로그인 화면으로 돌아가요', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: '로그아웃' }));
    await screen.findByRole('link', { name: 'GitHub으로 로그인' });
    expect(on.isSignedIn).toBe(false);
  });

  it('까닭을 적지 않으면 멈출 수 없어요', async () => {
    render(<App />);
    const dialog = await asked('과수원 이용 정지');
    type(dialog, /^이유/, '   ');
    press(dialog, '이용 정지');
    expect((await dialog.findByRole('alert')).textContent).toBe(NO_REASON);
    expect(on.organizations).toEqual([ORCHARD, HARBOR]);
    type(dialog, /^이유/, '약관을 어겼어요');
    press(dialog, '이용 정지');
    await closed();
    expect((await rowOf('과수원')).getByText('약관을 어겼어요')).toBeDefined();

    window.location.hash = '#/audit';
    const done = await rowOf('조직 이용 정지');
    expect(done.getAllByRole('cell').map(({ textContent }) => textContent)).toEqual([
      expect.any(String),
      'operator',
      '조직 이용 정지',
      '과수원',
      '약관을 어겼어요',
    ]);
    expect(on.audits).toHaveLength(1);
  });

  it('멈추지 않은 조직에는 지우기가 없어요', async () => {
    render(<App />);
    const names = async (row: string): Promise<(string | null)[]> =>
      (await rowOf(row)).getAllByRole('button').map((button) => button.textContent);
    expect(await names('과수원')).toEqual(['이용 정지']);
    expect(await names('항구')).toEqual(['정지 해제', '지우기']);

    const dialog = await asked('항구 정지 해제');
    type(dialog, /^이유/, '요금을 냈어요');
    press(dialog, '정지 해제');
    await closed();
    expect(await names('항구')).toEqual(['이용 정지']);
  });

  it('조직을 지우려면 이름을 그대로 적어야 해요', async () => {
    render(<App />);
    const dialog = await asked('항구 지우기');
    type(dialog, /^이유/, '서비스를 그만 쓴대요');
    press(dialog, '지우기');
    type(dialog, /^조직의 이름/, '항');
    press(dialog, '지우기');
    expect((await dialog.findByRole('alert')).textContent).toBe('입력한 이름이 조직의 이름과 달라요.');
    expect(on.organizations).toHaveLength(2);

    type(dialog, /^조직의 이름/, '항구');
    press(dialog, '지우기');
    await closed();
    expect(on.organizations).toEqual([ORCHARD]);
    expect(screen.queryByRole('cell', { name: '항구' })).toBeNull();
  });

  it('이름에 줄바꿈이 든 조직도 지울 수 있어요', async () => {
    on.organizations = [{ ...HARBOR, name: '항\n구' }];
    render(<App />);
    const dialog = await asked('항\n구 지우기');
    type(dialog, /^조직의 이름/, '항\n구');
    type(dialog, /^이유/, '서비스를 그만 쓴대요');
    press(dialog, '지우기');
    await closed();
    expect(on.organizations).toEqual([]);
  });

  it('사람을 되살리고 다시 멈출 수 있어요', async () => {
    window.location.hash = '#/people';
    render(<App />);
    const restoring = await asked('jimin-gh 정지 해제');
    type(restoring, /^이유/, '광고를 지웠어요');
    press(restoring, '정지 해제');
    await closed();
    expect((await rowOf('jimin-gh')).getByText('정상')).toBeDefined();

    const suspending = await asked('jimin-gh 이용 정지');
    type(suspending, /^이유/, '광고를 또 올렸어요');
    press(suspending, '이용 정지');
    await closed();
    const row = await rowOf('jimin-gh');
    expect(row.getByText('정지됨')).toBeDefined();
    expect(row.getByText('광고를 또 올렸어요')).toBeDefined();
  });

  it('답이 오기 전에는 창을 닫을 수 없어서 거절당한 것을 놓치지 않아요', async () => {
    const fetched = globalThis.fetch;
    let answer!: () => void;
    const isAnswered = new Promise<void>((resolve) => (answer = resolve));
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (init.method === 'POST') await isAnswered;
      return fetched(url, init);
    });
    render(<App />);
    const dialog = await asked('항구 지우기');
    expect(closesByEscape()).toEqual([true, true]);
    type(dialog, /^조직의 이름/, '항');
    type(dialog, /^이유/, '서비스를 그만 쓴대요');
    press(dialog, '지우기');
    const cancel = dialog.getByRole<HTMLButtonElement>('button', { name: '취소' });
    await waitFor(() => expect(cancel.disabled).toBe(true));
    expect(closesByEscape()).toEqual([false, false]);

    answer();
    await dialog.findByRole('alert');
    expect(closesByEscape()).toEqual([true, true]);
    press(dialog, '취소');
    await closed();
  });

  it('서버가 거절한 까닭을 그대로 보여 줘요', async () => {
    window.location.hash = '#/people';
    render(<App />);
    const dialog = await asked('jimin-gh 지우기');
    type(dialog, /^GitHub 아이디/, 'jimin-gh');
    type(dialog, /^이유/, '본인이 부탁했어요');
    press(dialog, '지우기');
    expect((await dialog.findByRole('alert')).textContent).toBe(STILL_SEATED);
    expect(dialog.getByLabelText<HTMLInputElement>(/^이유/).value).toBe('본인이 부탁했어요');
  });

  it('멈추려는 사이에 다른 운영자가 먼저 멈춰도 되살리는 창으로 바뀌지 않아요', async () => {
    render(<App />);
    const dialog = await asked('과수원 이용 정지');
    on.organizations = [{ ...ORCHARD, suspended: { at: 0, reason: '먼저 멈췄어요' } }];
    window.dispatchEvent(new Event('visibilitychange'));
    await screen.findByText('먼저 멈췄어요');
    expect(dialog.getByRole('heading').textContent).toBe('과수원 조직의 이용을 정지할까요?');
  });

  it('모두에게 끄기 전에 까닭을 물어요', async () => {
    on.switches = [{ ...BUILD, overrides: [{ organization: HARBOR, isOn: true }] }];
    window.location.hash = '#/features';
    render(<App />);
    await screen.findByRole('button', { name: '항구 (jimin) AI 구현 전체 설정 따르기' });
    expect(await settings('AI 구현')).toEqual(['전체 조직켬끄기', '항구 jimin켬전체 설정 따르기']);
    const dialog = await asked('AI 구현 전체 조직에서 끄기');
    expect(dialog.getByText(/따로 설정한 조직 1곳은 바뀌지 않아요\./)).toBeDefined();
    type(dialog, /^이유/, '   ');
    press(dialog, '끄기');
    expect((await dialog.findByRole('alert')).textContent).toBe(NO_REASON);
    expect(on.audits).toEqual([]);
    type(dialog, /^이유/, '모델이 답하지 않아요');
    press(dialog, '끄기');
    await closed();
    expect(await settings('AI 구현')).toEqual(['전체 조직끔켜기', '항구 jimin켬전체 설정 따르기']);
  });

  it('모두에게 끄려는 사이에 다른 운영자가 먼저 꺼도 켜는 창으로 바뀌지 않아요', async () => {
    window.location.hash = '#/features';
    render(<App />);
    const dialog = await asked('AI 구현 전체 조직에서 끄기');
    on.switches = [{ ...BUILD, isOn: false }];
    window.dispatchEvent(new Event('visibilitychange'));
    await screen.findByText('끔');
    type(dialog, /^이유/, '모델이 답하지 않아요');
    press(dialog, '끄기');
    await closed();
    expect(on.switches[0].isOn).toBe(false);
  });

  it('한 조직에만 다르게 정하고 다시 되돌릴 수 있어요', async () => {
    on.organizations = [ORCHARD, HARBOR, TWIN];
    window.location.hash = '#/features';
    render(<App />);
    const setting = await asked('AI 구현 한 조직만 따로 설정하기');
    await setting.findByRole('radio', { name: '항구 jimin' });
    type(setting, /^조직 검색/, ' 과수 ');
    const names = within(setting.getByRole('group', { name: '조직' }))
      .getAllByRole('radio')
      .map((each) => each.closest('label')!.textContent);
    expect(names).toEqual(['과수원 minji, harin', '과수원 taeo']);
    fireEvent.click(setting.getByRole('radio', { name: '과수원 taeo' }));
    type(setting, /^이유/, '너무 많이 만들어요');
    press(setting, '설정하기');
    expect(on.audits).toEqual([]);
    fireEvent.click(setting.getByRole('radio', { name: '끄기' }));
    press(setting, '설정하기');
    await closed();
    expect(await settings('AI 구현')).toEqual(['전체 조직켬끄기', '과수원 taeo끔전체 설정 따르기']);
    expect(on.switches[0].overrides).toEqual([{ organization: TWIN, isOn: false }]);

    window.location.hash = '#/organizations';
    const link = await screen.findByRole('link', { name: 'AI 구현 끔' });
    expect(link.closest('tr')!.textContent).toContain('taeo');
    expect(within(screen.getByRole('table')).getAllByRole('link')).toEqual([link]);
    fireEvent.click(link);

    const restoring = await asked('과수원 (taeo) AI 구현 전체 설정 따르기');
    type(restoring, /^이유/, '이제 괜찮아요');
    press(restoring, '전체 설정 따르기');
    await closed();
    expect(await settings('AI 구현')).toEqual(['전체 조직켬끄기']);

    window.location.hash = '#/audit';
    expect((await rowOf('AI 구현 · 과수원 · 끔')).getByText('너무 많이 만들어요')).toBeDefined();
    expect((await rowOf('AI 구현 · 과수원 · 전체 설정 따르기')).getByText('이제 괜찮아요')).toBeDefined();
  });

  it('조직을 고르지 않으면 보내지 않고, 고른 뒤에는 찾는 말을 바꿔도 풀리지 않아요', async () => {
    window.location.hash = '#/features';
    render(<App />);
    const setting = await asked('AI 구현 한 조직만 따로 설정하기');
    fireEvent.click(setting.getByRole('radio', { name: '끄기' }));
    type(setting, /^이유/, '너무 많이 만들어요');
    type(setting, /^조직 검색/, '등대');
    await setting.findByText('검색 결과가 없어요.');
    press(setting, '설정하기');
    expect((await setting.findByRole('alert')).textContent).toBe('조직을 골라 주세요.');

    type(setting, /^조직 검색/, '');
    fireEvent.click(setting.getByRole('radio', { name: '항구 jimin' }));
    type(setting, /^조직 검색/, '과수');
    expect(setting.getByRole<HTMLInputElement>('radio', { name: '항구 jimin' }).checked).toBe(true);
    press(setting, '설정하기');
    await closed();
    expect(on.switches[0].overrides).toEqual([{ organization: HARBOR, isOn: false }]);
  });

  it('조직을 받지 못하면 알리고, 고른 조직 없이 보내지 않아요', async () => {
    const fetched = globalThis.fetch;
    vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
      url === '/api/organizations' ? Promise.reject(new TypeError('Failed to fetch')) : fetched(url, init),
    );
    window.location.hash = '#/features';
    render(<App />);
    const lost = (await screen.findByRole('alert')).textContent;
    const setting = await asked('AI 구현 한 조직만 따로 설정하기');
    fireEvent.click(setting.getByRole('radio', { name: '끄기' }));
    type(setting, /^이유/, '너무 많이 만들어요');
    press(setting, '설정하기');
    await waitFor(() =>
      expect(setting.getAllByRole('alert').map(({ textContent }) => textContent)).toEqual([
        lost,
        '조직을 골라 주세요.',
      ]),
    );
  });

  it('이름이 같은 두 조직을 관리자로 가려서 고른 쪽만 되돌려요', async () => {
    const both = [ORCHARD, TWIN].map((organization) => ({ organization, isOn: false }));
    on.organizations = [ORCHARD, TWIN];
    on.switches = [{ ...BUILD, overrides: both }];
    window.location.hash = '#/features';
    render(<App />);
    const restoring = await asked('과수원 (taeo) AI 구현 전체 설정 따르기');
    expect(restoring.getByRole('heading').textContent).toContain('과수원 (taeo) 조직');
    type(restoring, /^이유/, '이제 괜찮아요');
    press(restoring, '전체 설정 따르기');
    await closed();
    expect(await settings('AI 구현')).toEqual(['전체 조직켬끄기', '과수원 minji, harin끔전체 설정 따르기']);
    expect(on.switches[0].overrides).toEqual([both[0]]);
  });

  it('서버에 기능이 늘면 화면에도 저절로 나와요', async () => {
    const added = { ...BUILD, id: 'voice' as SwitchId, label: '음성 입력', guide: '말로 아이디어를 적어요.' };
    on.switches = [BUILD, { ...added, overrides: [{ organization: ORCHARD, isOn: false }] }];
    render(<App />);
    fireEvent.click(await screen.findByRole('link', { name: '음성 입력 끔' }));
    expect(await settings('음성 입력')).toEqual(['전체 조직켬끄기', '과수원 minji, harin끔전체 설정 따르기']);
    expect(screen.getByText('말로 아이디어를 적어요.')).toBeDefined();
    const dialog = await asked('음성 입력 전체 조직에서 끄기');
    type(dialog, /^이유/, '아직 잘 안 돼요');
    press(dialog, '끄기');
    await closed();
    expect(await settings('음성 입력')).toEqual(['전체 조직끔켜기', '과수원 minji, harin끔전체 설정 따르기']);
    window.location.hash = '#/audit';
    expect((await rowOf('음성 입력 · 전체 조직 · 끔')).getByText('아직 잘 안 돼요')).toBeDefined();
  });

  it('따로 정한 기능을 받지 못하면 없는 것처럼 두지 않고 알려요', async () => {
    const fetched = globalThis.fetch;
    vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
      url === '/api/switches' ? Promise.reject(new TypeError('Failed to fetch')) : fetched(url, init),
    );
    render(<App />);
    await screen.findByRole('cell', { name: '과수원' });
    expect(await screen.findByRole('alert')).toBeDefined();
  });

  it('보이는 말로 찾아서 그 말이 든 줄만 남겨요', async () => {
    on.audits = ['항구', ''].map((label, id) => ({
      id,
      at: 0,
      operator: 'operator',
      action: 'person.delete',
      target: 'gone',
      label,
      reason: '본인이 부탁했어요',
    }));
    render(<App />);
    await screen.findByRole('cell', { name: '과수원' });
    const shown = (typed: string): (string | null)[] => {
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: typed } });
      const names = screen.queryAllByRole('cell', { name: /^(과수원|항구|지워진 계정)$/ });
      return names.map((cell) => cell.textContent);
    };
    expect(shown(' HARIN ')).toEqual(['과수원']);
    expect(shown('정지됨')).toEqual(['항구']);
    expect(shown('정상')).toEqual(['과수원']);
    expect(screen.getByRole('status').textContent).toBe('1 / 2');
    expect(shown('등대')).toEqual([]);
    expect(screen.getByText('검색 결과가 없어요.')).toBeDefined();
    expect(shown('')).toEqual(['과수원', '항구']);

    window.location.hash = '#/audit';
    await screen.findByRole('cell', { name: '지워진 계정' });
    expect(shown('지워진 계정')).toEqual(['지워진 계정']);
  });

  it('인터넷이 끊겼을 때 누른 것은 보내지 못했다고 알리고 나중에 몰래 보내지 않아요', async () => {
    render(<App />);
    const dialog = await asked('과수원 이용 정지');
    type(dialog, /^이유/, '약관을 어겼어요');
    const fetched = globalThis.fetch;
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    window.dispatchEvent(new Event('offline'));
    press(dialog, '이용 정지');
    await dialog.findByRole('alert');
    press(dialog, '취소');

    vi.stubGlobal('fetch', fetched);
    window.dispatchEvent(new Event('online'));
    window.location.hash = '#/audit';
    await screen.findByText('아직 없어요.');
    expect(on.organizations).toEqual([ORCHARD, HARBOR]);
  });

  it('서버에 닿지 못하면 비어 있다고 하지 않고 알려요', async () => {
    const lost = '서버에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.';
    render(<App />);
    await screen.findByRole('cell', { name: '과수원' });
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    window.location.hash = '#/people';
    expect((await screen.findByRole('alert')).textContent).toBe(lost);
    expect(screen.queryByText('아직 없어요.')).toBeNull();
    expect(screen.getByRole('navigation')).toBeDefined();

    cleanup();
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('Bad Gateway', { status: 502 })));
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe(lost);
  });
});
