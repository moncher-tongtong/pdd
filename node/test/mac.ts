import { setTimeout as rest } from 'node:timers/promises';
import { admitted } from './seed.js';
import type { CallKind, CallReport, Calls, Turn, TurnReport } from '../src/runner/runner.contract.js';
import type { Served } from './server.js';

/** 하는 동안 알릴 것을 알려요. */
type Tell<Kind extends CallKind> = (told: Calls[Kind]['told']) => Promise<unknown>;

/** 일마다 할 것이에요. 던지면 그 까닭으로 하지 못했다고 알려요. */
export type Script = {
  [Kind in CallKind]?: (
    ask: Calls[Kind]['ask'],
    tell: Tell<Kind>,
  ) => Calls[Kind]['answer'] | Promise<Calls[Kind]['answer']>;
};

const TEST = 'ShareTests/한 명에게만 보내요';
/** 규칙이 모두 적힌 사본이에요. 확인할 규칙보다 많아도 돼요. */
export const COPY: Calls['workspace.map']['answer'] = {
  definition: {
    rules: [
      { id: 'one-friend', text: '한 번에 한 명에게 보내요.', targets: [], tests: [TEST] },
      { id: 'near-photo', text: '버튼이 사진 옆에 보여요.', targets: [] },
    ],
  },
  structure: {
    nodes: [],
    links: [],
    tests: [TEST],
    events: [{ name: 'photoSent', key: 'photo_sent', uses: [{ file: 'Share.swift', line: 1 }] }],
    results: { ranAt: 1, outcomes: { [TEST]: 'passed' } },
  },
};

export const SESSION = '01234567-89ab-cdef-0123-456789abcdef';

/** 사본에서 하는 일이에요. `PRD`대로 만든 것으로 보고 처음부터 통과하고, 화면으로 확인할 규칙마다 이미지가 있어요. */
export const COPIES: Script = {
  'workspace.open': () => [],
  'workspace.restore': () => [],
  'workspace.commit': () => null,
  'workspace.check': () => COPY,
  'workspace.unseen': () => [],
  'workspace.made': () => ({ range: { base: 'a'.repeat(40), head: 'b'.repeat(40) }, files: [] }),
  'workspace.shot': () => btoa('png'),
  'workspace.map': () => COPY,
  'workspace.propose': () => null,
  'workspace.merge': ({ checked }) => checked,
};

/** `PRD`를 한 번에 다 만든 에이전트의 답이에요. */
export const MADE: Calls['build.build']['answer'] = {
  outcome: { counted: [{ event: '친구에게 보내기', key: 'photo_sent' }] },
  session: SESSION,
};

interface Given {
  id: string;
  kind: CallKind;
  ask: unknown;
}

/**
 * 러너와 서버의 약속대로 할 일을 묻고 답하는 Mac이에요.
 *
 * `on`을 부르면 스스로 묻고 `script`대로 해요. `script`에 없는 일은 맡기만 하고 답하지 않아서 테스트가 `report`로 답해요.
 */
export class ScriptedMac {
  /** 시킨 일이에요. 같은 일을 다시 시키면 한 번만 적어요. */
  readonly given: Given[] = [];
  /** 멈추라고 한 일이에요. */
  readonly stopped = new Set<string>();
  /** 하고 있는 일이에요. */
  holding: string[] = [];
  private power = new AbortController();

  constructor(
    private readonly url: string,
    private readonly token: string,
    public projects: TurnReport['projects'],
    private readonly script: Script = {},
  ) {}

  send(method: 'POST' | 'PUT', path: string, body: unknown, version = '0.0.4'): Promise<Response> {
    return fetch(`${this.url}/runner/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
        'PDD-Version': version,
      },
      body: JSON.stringify(body),
      signal: this.power.signal,
    });
  }

  /** 할 일이 있는지 한 번 묻고, 지우라는 사본은 지워요. 알릴 것이 없으면 서버가 답을 붙잡고 있어요. */
  async turn(): Promise<Turn> {
    const response = await this.send('POST', 'turns', { projects: this.projects, holding: this.holding });
    if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
    const turn = (await response.json()) as Turn;
    for (const call of turn.start)
      if (!this.given.some(({ id }) => id === call.id)) {
        this.given.push(call);
        this.holding.push(call.id);
      }
    for (const id of turn.stop) this.stopped.add(id);
    this.projects = this.projects.map((project) => ({
      ...project,
      copies: project.copies.filter(
        (copy) => !turn.drop.some((drop) => drop.project === project.id && drop.request === copy),
      ),
    }));
    return turn;
  }

  /** 맡은 일을 알리고 서버가 답한 상태 코드를 돌려줘요. */
  async report(id: string, report: Partial<CallReport>): Promise<number> {
    const { status } = await this.send('POST', `calls/${id}`, { from: 0, told: [], ...report });
    if (report.end) this.holding = this.holding.filter((held) => held !== id);
    return status;
  }

  /** `kind`의 일을 `count`번째로 시킬 때까지 기다려요. */
  take<Kind extends CallKind>(kind: Kind, count = 1): Promise<{ id: string; ask: Calls[Kind]['ask'] }> {
    return vi.waitFor(() => {
      const same = this.given.filter((call) => call.kind === kind);
      expect(same.length, kind).toBeGreaterThanOrEqual(count);
      return same[count - 1] as { id: string; ask: Calls[Kind]['ask'] };
    });
  }

  /** Nod를 켜서 끌 때까지 스스로 묻고 일해요. 서버가 답하지 않으면 다시 물어요. */
  on(): void {
    this.power = new AbortController();
    void this.work(this.power.signal);
  }

  /** Nod를 꺼요. 하던 일은 모두 잊어요. */
  off(): void {
    this.power.abort();
    this.holding = [];
  }

  private async work(power: AbortSignal): Promise<void> {
    while (!power.aborted) {
      const known = this.given.length;
      await this.turn().catch(() => rest(10));
      for (const call of this.given.slice(known)) void this.perform(call).catch(() => {});
    }
  }

  private async perform({ id, kind, ask }: Given): Promise<void> {
    const act = this.script[kind] as
      ((ask: unknown, tell: (told: unknown) => unknown) => unknown) | undefined;
    if (!act) return;
    let from = 0;
    const tell = (told: unknown): Promise<number> => this.report(id, { from: from++, told: [told] });
    const end = await Promise.resolve(act(ask, tell)).then(
      (answer) => ({ answer }),
      ({ message }: Error) => ({ problem: message }),
    );
    await this.report(id, { from, end });
  }
}

/** `ats`의 프로젝트를 연 `person`의 Mac이에요. 켜지 않은 채이고, 서버를 닫을 때 함께 꺼요. */
export function macIn(
  on: Served,
  url: string,
  {
    script,
    person = on.person,
    ats = [on.at],
    id = on.macOf(person),
    repository,
  }: { script?: Script; person?: string; ats?: string[]; id?: string; repository?: string } = {},
): ScriptedMac {
  const projects = ats.map((at) => ({ id: at.slice('/projects/'.length), copies: [], repository }));
  const mac = new ScriptedMac(url, admitted(on.app, person, id, '작업실 Mac'), projects, script);
  on.closing.push(() => mac.off());
  return mac;
}
