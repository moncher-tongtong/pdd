import { randomUUID } from 'node:crypto';
import { setTimeout as rest } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { Call, CallKind, CallReport, Calls, Turn, TurnReport } from '../../runner/runner.contract.js';
import { ANSWERS } from './constants/runner-answer.constant.js';
import { HOLD_MILLISECONDS, ONLINE_MILLISECONDS, WAITS } from './constants/runner.constant.js';
import type { Runner } from './entities/runner.entity.js';
import { LostCall, Mac } from './interfaces/mac.interface.js';
import type { LinkedMac } from './interfaces/mac.interface.js';
import { RunnerRepository } from './interfaces/runner-repository.interface.js';

const UNLINKED = '이 프로젝트의 일을 할 Mac이 없어요. 관리자가 Mac의 PDD에서 앱의 폴더를 이어요.';
const UNOPENED = '이은 Mac의 PDD가 이 앱의 폴더를 열지 않았어요. 그 Mac에서 앱의 폴더를 다시 이어요.';

/** 할 일이 있는지 묻고 있는 Mac이에요. */
interface Station {
  /** 이 Mac이 연 프로젝트마다, 일하지 못하는 까닭이에요. */
  projects: Map<string, string | undefined>;
  /** 붙잡고 있는 물음에 바로 답하게 해요. */
  release: AbortController;
  closing: NodeJS.Timeout;
}

/** 시켰지만 아직 끝나지 않은 일이에요. */
interface Pending {
  call: Call;
  /** 마지막으로 시킨 Mac이에요. 아직 어디에도 시키지 못했으면 없어요. */
  taker?: string;
  /** 그 Mac이 맡았다고 알렸는지예요. */
  isHeld: boolean;
  /** 받은 진행의 수예요. */
  heard: number;
  /** 그만두라고 했고, Mac이 멈추기를 기다려요. */
  canceled?: Error;
  onTold?: (told: never) => void;
  resolve: (answer: never) => void;
  reject: (reason: Error) => void;
}

/** Mac의 id는 그 사람의 것끼리만 달라요. */
const keyOf = ({ person, id }: Runner): string => `${person} ${id}`;

/** 프로젝트가 시킨 일을 이은 Mac이 물으러 올 때 넘겨주고, 돌아온 진행과 답을 시킨 곳에 전해요. */
@Injectable()
export class RunnerHub extends Mac implements OnModuleDestroy {
  readonly changes = new Subject<string>();
  private readonly stations = new Map<string, Station>();
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly runnerRepository: RunnerRepository) {
    super();
  }

  linked(project: string): LinkedMac | undefined {
    const linked = this.runnerRepository.linked(project);
    if (!linked) return undefined;
    const { signedIn, ...runner } = linked;
    const station = signedIn ? this.stations.get(keyOf(runner)) : undefined;
    if (!station) return { ...runner, online: false };
    const problem = station.projects.has(project) ? station.projects.get(project) : UNOPENED;
    return { ...runner, online: true, problem };
  }

  away(project: string): string | undefined {
    const mac = this.linked(project);
    if (!mac) return UNLINKED;
    if (!mac.online) return `이은 Mac의 PDD가 꺼져 있어요. 그 Mac에서 PDD를 켜요: ${mac.name}`;
    return this.stations.get(keyOf(mac))!.projects.has(project) ? undefined : UNOPENED;
  }

  async call<Kind extends CallKind>(
    project: string,
    kind: Kind,
    ask: Calls[Kind]['ask'],
    { signal, onTold }: { signal?: AbortSignal; onTold?: (told: Calls[Kind]['told']) => void } = {},
  ): Promise<Calls[Kind]['answer']> {
    signal?.throwIfAborted();
    const away = this.away(project);
    if (away && !WAITS[kind]) throw new Error(away);
    const id = randomUUID();
    const cancel = (): void => this.cancel(id, signal!.reason as Error);
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      return await new Promise((resolve, reject) => {
        const call = { id, project, kind, ask };
        this.pending.set(id, { call, isHeld: false, heard: 0, onTold, resolve, reject });
        const mac = this.linked(project);
        if (mac) this.release(keyOf(mac));
      });
    } finally {
      signal?.removeEventListener('abort', cancel);
    }
  }

  /** Mac의 이름과 열쇠를 새로 적어요. 앞의 열쇠로 묻던 것은 꺼진 것으로 봐요. */
  admit(runner: Runner, pass: Parameters<RunnerRepository['keep']>[1]): void {
    this.moving(runner, () => {
      this.runnerRepository.keep(runner, pass);
      this.forget(keyOf(runner));
    });
    this.settle();
  }

  /** Mac이 연 프로젝트와 하고 있는 일을 듣고, 새로 할 일과 멈출 일을 알려 줘요. `holds`면 알려 줄 것이 생길 때까지 붙잡아 둬요. */
  async turn(
    runner: Runner,
    { projects, holding }: TurnReport,
    holds: boolean,
  ): Promise<Pick<Turn, 'start' | 'stop'>> {
    const key = keyOf(runner);
    const station: Station = {
      projects: new Map(projects.map(({ id, problem }) => [id, problem])),
      release: new AbortController(),
      closing: setTimeout(() => this.close(runner), ONLINE_MILLISECONDS).unref(),
    };
    this.moving(runner, () => {
      this.forget(key);
      this.stations.set(key, station);
    });
    this.hear(key, holding);
    const given = this.given(key, holding);
    if (given.start.length || given.stop.length || !holds) return given;
    await rest(HOLD_MILLISECONDS, undefined, { signal: station.release.signal }).catch(() => {});
    // 기다리는 사이에 새로 물었거나 열쇠가 바뀌었으면, 이 답은 받을 곳이 없어요.
    return this.stations.get(key) === station ? this.given(key, holding) : { start: [], stop: [] };
  }

  /** 모르는 일이거나 그 Mac에 시킨 일이 아니면 `false`예요. */
  report(runner: Runner, id: string, { from, told, end }: CallReport): boolean {
    const pending = this.pending.get(id);
    const key = keyOf(runner);
    if (!pending || pending.taker !== key || !this.works(key, pending.call.project)) return false;
    pending.isHeld = true;
    const { answer, told: progress } = ANSWERS[pending.call.kind];
    const fresh = told.slice(Math.max(0, pending.heard - from));
    if (!fresh.every(progress) || (end && 'answer' in end && !answer(end.answer))) {
      const { kind } = pending.call;
      this.fail(pending, new Error(`Mac이 알린 것의 모양이 약속과 달라요. PDD를 새로 받아요: ${kind}`));
      return true;
    }
    pending.heard = Math.max(pending.heard, from + told.length);
    for (const item of fresh) pending.onTold?.(item as never);
    if (!end) return true;
    if ('problem' in end) this.fail(pending, new Error(end.problem));
    else {
      this.pending.delete(id);
      pending.resolve(end.answer as never);
    }
    return true;
  }

  /** 프로젝트를 다른 Mac에 이었거나 끊었어요. 앞의 Mac에 시킨 일은 더 기다리지 않아요. */
  relinked(project: string): void {
    this.settle();
    this.changes.next(project);
  }

  onModuleDestroy(): void {
    this.changes.complete();
    for (const key of this.stations.keys()) this.forget(key);
  }

  /** 하던 Mac이 켜져 있으면 정말 멈출 때까지 기다려요. */
  private cancel(id: string, reason: Error): void {
    const pending = this.pending.get(id)!;
    pending.canceled = reason;
    this.settle();
    this.release(pending.taker);
  }

  /** 묻지 않은 지 오래됐어요. 기다릴 수 있는 일은 그대로 두고, 그 Mac이 다시 물으러 오면 이어서 해요. */
  private close(runner: Runner): void {
    this.forget(keyOf(runner));
    // 그사이 로그아웃한 것은 아직 아무에게도 알리지 않아서, 꺼진 것과 함께 알려요.
    for (const project of this.runnerRepository.projectsOf(runner)) this.changes.next(project);
    this.settle();
  }

  private forget(key: string): void {
    const station = this.stations.get(key);
    if (!station) return;
    clearTimeout(station.closing);
    this.stations.delete(key);
    station.release.abort();
  }

  private release(key: string | undefined): void {
    if (key) this.stations.get(key)?.release.abort();
  }

  /** `move`로 켜져 있는지나 일하지 못하는 까닭이 달라진 프로젝트를 알려요. */
  private moving(runner: Runner, move: () => void): void {
    const told = (project: string): string => JSON.stringify(this.linked(project));
    const before = new Map(this.runnerRepository.projectsOf(runner).map((id) => [id, told(id)]));
    move();
    for (const [project, was] of before) if (told(project) !== was) this.changes.next(project);
  }

  /** 시킨 일을 Mac이 맡았는지, 맡았다가 놓쳤는지 봐요. */
  private hear(key: string, holding: string[]): void {
    for (const pending of this.pending.values()) {
      const { call, taker, isHeld, canceled } = pending;
      if (taker !== key) continue;
      if (holding.includes(call.id)) pending.isHeld = true;
      else if (canceled || isHeld) this.fail(pending, new LostCall());
    }
    this.settle();
  }

  private given(key: string, holding: string[]): Pick<Turn, 'start' | 'stop'> {
    const { projects } = this.stations.get(key)!;
    const start = [...this.pending.values()].filter(
      ({ call, isHeld, canceled }) =>
        !isHeld && !canceled && projects.has(call.project) && this.works(key, call.project),
    );
    for (const pending of start) pending.taker = key;
    const isWanted = (id: string): boolean => {
      const pending = this.pending.get(id);
      return pending?.taker === key && !pending.canceled;
    };
    return { start: start.map(({ call }) => call), stop: holding.filter((id) => !isWanted(id)) };
  }

  /** 더 기다려도 답이 오지 않을 일을 끝내요. */
  private settle(): void {
    for (const pending of this.pending.values()) {
      const { call, taker, canceled } = pending;
      const away = WAITS[call.kind] ? undefined : this.away(call.project);
      const isLost = taker !== undefined && !this.works(taker, call.project);
      const isStopped = canceled && !(taker && this.stations.has(taker));
      if (away) this.fail(pending, new Error(away));
      else if (isLost || isStopped) this.fail(pending, new LostCall());
    }
  }

  private fail(pending: Pending, reason: Error): void {
    this.pending.delete(pending.call.id);
    pending.reject(pending.canceled ?? reason);
  }

  /** 로그인이 살아 있고 이 프로젝트를 맡은 Mac인지예요. */
  private works(key: string, project: string): boolean {
    const linked = this.runnerRepository.linked(project);
    return linked !== undefined && linked.signedIn && keyOf(linked) === key;
  }
}
