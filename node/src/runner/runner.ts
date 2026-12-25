import { once } from 'node:events';
import { join } from 'node:path';
import { isProject, refusal } from './checks.js';
import { repositoryOf } from '../infrastructure/workspace/github.js';
import { gone } from './folder.js';
import { LinkedApp } from './handlers.js';
import { Progress } from './progress.js';
import { Relay } from './relay.js';
import type { Call, CallKind, Handlers, Turn, TurnReport } from './runner.contract.js';
import { isAccepted, rest, restAfter, sentence, ServerLink, whyFailed } from './server-link.js';
import type { Answered } from './server-link.js';

/** 새로 시킨 것이 없으면 이보다 자주 묻지 않아요. */
const TURN_GAP_MS = 1000;
/** 대화를 쓰는 대로 보내되 이보다 자주 보내지 않아요. */
const TELL_GAP_MS = 250;
/** 끄라고 한 뒤에 하던 일이 꺼지기를 기다리는 시간이에요. 시작한 병합은 이 안에 마쳐요. */
const CLOSE_MS = 10_000;

/** 앱이 표준 입력에 한 줄씩 적어 줘요. `folders`는 이 Mac을 쓰는 사람이 이은 폴더이고, 키는 프로젝트의 id예요. */
export interface Order {
  server: string;
  token: string;
  folders: Record<string, string>;
}

/** 앱에 표준 출력으로 한 줄씩 알려요. */
export type News = { working: number } | { signedOut: true } | { outdated: string };

interface Held {
  project: string;
  /** 하던 일을 멈춰요. */
  stop: AbortController;
  /** 답을 기다리는 곳이 없어서 더 알리지 않아요. */
  forget: AbortController;
}

/** 서버에 할 일이 있는지 묻고, 이 Mac에 이은 폴더에서 해요. */
export class Runner {
  private link?: ServerLink;
  private readonly apps = new Map<string, { app: LinkedApp; unlinked: AbortController }>();
  private readonly held = new Map<string, Held>();
  private readonly working = new Set<Promise<void>>();
  private readonly relay = new Relay(
    (path, body, signal) => this.send('PUT', path, body, signal),
    () => this.changed.abort(),
  );
  private readonly closed = new AbortController();
  /** 서버에 알릴 것이 바뀌었어요. 기다리던 것을 끊고 바로 다시 물어요. */
  private changed = new AbortController();

  constructor(
    private readonly copies: string,
    private readonly keys: string,
    private readonly say: (news: News) => void,
  ) {}

  /** 마지막에 받은 것만 따라요. */
  follow({ server, token, folders }: Order): void {
    this.link = new ServerLink(server, token);
    for (const [project, { app }] of this.apps) if (folders[project] !== app.folder) this.unlink(project);
    for (const [project, folder] of Object.entries(folders)) {
      if (this.apps.has(project)) continue;
      if (isProject(project)) this.linkApp(project, folder);
      else console.error(`프로젝트의 id가 아니라서 연결하지 않았어요: ${project}`);
    }
    this.changed.abort();
  }

  close(): void {
    this.closed.abort();
    this.changed.abort();
  }

  /** 끄라고 하거나 이 Nod가 너무 오래돼서 일할 수 없을 때까지 돌아요. */
  async run(): Promise<void> {
    let failures = 0;
    while (!this.closed.signal.aborted) {
      this.changed = new AbortController();
      const { signal } = this.changed;
      if (!this.link) {
        await once(signal, 'abort');
        continue;
      }
      try {
        const gap = rest(TURN_GAP_MS, signal);
        const turn = await this.turn(signal);
        failures = 0;
        if (!this.take(turn)) await gap;
      } catch (error) {
        if (signal.aborted) continue;
        console.error(`서버에서 작업 목록을 가져오지 못했어요. ${whyFailed(error as Error)}`);
        await restAfter(++failures, signal);
      }
    }
    this.stopAll();
    await Promise.race([Promise.all(this.working), rest(CLOSE_MS, new AbortController().signal)]);
  }

  private async turn(signal: AbortSignal): Promise<Turn> {
    const report: TurnReport = {
      projects: await Promise.all(
        [...this.apps].map(async ([id, { app }]) => ({
          id,
          problem: gone(app.folder) ?? this.relay.problem(id),
          copies: app.requests(),
          repository: gone(app.folder) ? undefined : await repositoryOf(app.folder, signal),
        })),
      ),
      holding: [...this.held.keys()],
    };
    const answered = await this.send('POST', '/runner/turns', JSON.stringify(report), signal);
    if (!isAccepted(answered)) throw new Error(sentence(answered));
    return JSON.parse(answered.body) as Turn;
  }

  /** 새로 시킨 것이 있었는지 돌려줘요. 서버는 이 Mac이 맡았다고 알릴 때까지 같은 일을 다시 시켜요. */
  private take({ start, stop, drop }: Turn): boolean {
    let isNew = false;
    for (const id of stop) {
      const held = this.held.get(id);
      if (!held || held.stop.signal.aborted) continue;
      held.stop.abort(new Error('서버에서 작업이 취소돼서 멈췄어요.'));
      isNew = true;
    }
    for (const { project, request, removedAt } of drop) {
      const app = this.apps.get(project)?.app;
      if (!app?.requests().includes(request)) continue;
      void app.drop(request, removedAt);
      isNew = true;
    }
    for (const call of start) {
      if (this.held.has(call.id)) continue;
      this.start(call);
      isNew = true;
    }
    return isNew;
  }

  private start(call: Call): void {
    const held = { project: call.project, stop: new AbortController(), forget: new AbortController() };
    this.held.set(call.id, held);
    this.sayWorking();
    const progress = new Progress(call.kind === 'chat.reply');
    const work = this.work(call, (told) => progress.tell(told), held.stop.signal).then(
      (answer) => progress.finish({ answer: answer ?? null }),
      (error: Error) => {
        const { aborted, reason } = held.stop.signal;
        progress.finish({ problem: (aborted ? (reason as Error) : error).message });
      },
    );
    this.working.add(work);
    void work.then(() => this.working.delete(work));
    void this.report(call.id, held, progress);
  }

  private async work(call: Call, onTold: (told: unknown) => void, signal: AbortSignal): Promise<unknown> {
    const app = this.apps.get(call.project)?.app;
    if (!app) throw new Error('이 Mac에 연결한 프로젝트가 아니에요.');
    const problem = gone(app.folder) ?? refusal(call);
    if (problem) throw new Error(problem);
    return handle(app.handlers, call, onTold, signal);
  }

  /** 진행과 답을 서버가 받았다고 할 때까지 알려요. */
  private async report(id: string, held: Held, progress: Progress): Promise<void> {
    const { signal } = held.forget;
    let failures = 0;
    while (!signal.aborted) {
      const report = await progress.next();
      try {
        const path = `/runner/calls/${encodeURIComponent(id)}`;
        const answered = await this.send('POST', path, JSON.stringify(report), signal);
        // 서버가 모르는 일이에요. 서버가 다시 뜨면서 놓쳤거나 이미 그만둔 것이에요.
        if (answered.status === 410) {
          held.stop.abort();
          break;
        }
        if (answered.status === 413) progress.refused(report);
        else if (!isAccepted(answered)) throw new Error(sentence(answered));
        else if (report.end) break;
        else progress.received(report);
        failures = 0;
        await rest(TELL_GAP_MS, signal);
      } catch (error) {
        if (signal.aborted) break;
        console.error(`작업 상황을 서버에 보내지 못했어요. ${whyFailed(error as Error)}`);
        await restAfter(++failures, signal);
      }
    }
    if (this.held.get(id) !== held) return;
    this.held.delete(id);
    this.sayWorking();
  }

  private async send(
    method: 'POST' | 'PUT',
    path: string,
    body: string | Buffer,
    signal: AbortSignal,
  ): Promise<Answered> {
    const { link } = this;
    if (!link) throw new Error('로그인이 풀렸어요.');
    const answered = await link.send(method, path, body, signal);
    // 새 열쇠를 받은 뒤에 앞의 열쇠로 보낸 것의 답이 올 수도 있어요.
    if (answered.status === 401 && this.link === link) this.signOut();
    if (answered.status === 426 && !this.closed.signal.aborted) {
      this.say({ outdated: sentence(answered) });
      this.close();
    }
    return answered;
  }

  private signOut(): void {
    this.link = undefined;
    this.stopAll();
    this.say({ signedOut: true });
    this.changed.abort();
  }

  /** 하던 일을 모두 멈추고, 서버에 알리지도 않아요. */
  private stopAll(): void {
    for (const project of this.apps.keys()) this.unlink(project);
    for (const { forget } of this.held.values()) forget.abort();
    this.held.clear();
    this.sayWorking();
  }

  private linkApp(project: string, folder: string): void {
    const unlinked = new AbortController();
    this.apps.set(project, {
      app: new LinkedApp(folder, join(this.copies, project), join(this.keys, project)),
      unlinked,
    });
    void this.relay.watch(project, folder, unlinked.signal);
  }

  private unlink(project: string): void {
    this.apps.get(project)!.unlinked.abort();
    this.apps.delete(project);
    for (const held of this.held.values())
      if (held.project === project)
        held.stop.abort(new Error('이 Mac에서 앱 폴더를 바꾸거나 연결을 끊어서 멈췄어요.'));
  }

  private sayWorking(): void {
    this.say({ working: this.held.size });
  }
}

/** 일의 종류와 묻는 것의 짝을 컴파일러가 알아보게 해요. */
const handle = <Kind extends CallKind>(
  handlers: Handlers,
  { kind, ask }: Call<Kind>,
  onTold: (told: unknown) => void,
  signal: AbortSignal,
): Promise<unknown> => handlers[kind](ask, onTold, signal);
