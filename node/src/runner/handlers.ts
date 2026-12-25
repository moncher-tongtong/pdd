import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { claudeAgent, claudeOffer } from '../infrastructure/claude/claude.agent.js';
import { codexAgent, codexOffer } from '../infrastructure/codex/codex.agent.js';
import { FlyAppHost } from '../infrastructure/remote/app-host/fly-app.host.js';
import { AppleAppStore } from '../infrastructure/remote/app-store/apple-app.store.js';
import { flagSourceIn, metricSourceIn } from '../infrastructure/remote/chosen-remote.source.js';
import { GitAppWorkspace } from '../infrastructure/workspace/git-app-workspace.js';
import { miseEnv } from '../infrastructure/workspace/mise-env.js';
import { refreshReadingCopy } from '../infrastructure/workspace/reading-copy.js';
import { isRequest } from './checks.js';
import type { Handlers } from './runner.contract.js';

const AGENTS = { claude: claudeAgent, codex: codexAgent };
const OFFERS = { claude: claudeOffer, codex: codexOffer };

/** 사본마다 마지막으로 맡은 일이에요. 폴더를 다시 이어도 앞의 일이 꺼지기 전에 같은 사본을 만지지 않게 함께 봐요. */
const last = new Map<string, Promise<void>>();

/** 같은 사본에서 하는 일은 앞의 것을 마친 뒤에 하나씩 해요. */
function inOrder<Answer>(copy: string, work: () => Promise<Answer>): Promise<Answer> {
  const done = (last.get(copy) ?? Promise.resolve()).then(work);
  const settled = done.then(
    () => {},
    () => {},
  );
  last.set(copy, settled);
  return done;
}

/** 이 Mac에 이은 폴더 하나예요. */
export class LinkedApp {
  readonly handlers: Handlers;
  private readonly workspace: GitAppWorkspace;
  /** 지우라고 해서 지우고 있거나, 지우지 않고 남은 사본이에요. */
  private readonly dropped = new Set<string>();

  /** `copies`는 이 앱의 사본을, `keys`는 이 앱을 내놓는 열쇠를 두는 폴더예요. 열쇠는 에이전트가 쓰는 사본 밖에 둬요. */
  constructor(
    readonly folder: string,
    private readonly copies: string,
    keys: string,
  ) {
    const workspace = new GitAppWorkspace(folder, copies);
    this.workspace = workspace;
    this.handlers = handlersIn(folder, copies, keys, workspace);
  }

  /** 사본이 남아 있는 요청이에요. 지우라고 했는데 남은 것까지 알리면 서버가 쉬지 않고 다시 지우라고 해요. */
  requests(): string[] {
    if (!existsSync(this.copies)) return [];
    return readdirSync(this.copies).filter((name) => isRequest(name) && !this.dropped.has(name));
  }

  async drop(request: string, removedAt?: number): Promise<void> {
    this.dropped.add(request);
    try {
      await inOrder(join(this.copies, request), async () => {
        if (await this.workspace.isAhead(request, removedAt))
          throw new Error('서버에 없는 변경이 있어서 지우지 않았어요.');
        await this.workspace.discard(request);
      });
      this.dropped.delete(request);
    } catch (error) {
      console.error(
        `작업용 복사본을 지우지 못했어요: ${join(this.copies, request)}\n${(error as Error).message}`,
      );
    }
  }
}

function handlersIn(folder: string, copies: string, keys: string, workspace: GitAppWorkspace): Handlers {
  const reading = join(copies, 'main');
  const releasing = join(copies, 'release');
  const store = new AppleAppStore(folder, releasing, keys);
  const host = new FlyAppHost(folder, releasing, keys);
  const folders = { app: folder, reading, copies };
  const inCopy = <Answer>(request: string, work: () => Promise<Answer>): Promise<Answer> =>
    inOrder(join(copies, request), work);
  const refresh = (signal: AbortSignal): Promise<void> =>
    inOrder(reading, () => refreshReadingCopy(folder, reading, signal));
  return {
    'agent.offer': ({ agent }) => OFFERS[agent](),
    'idea.write': async ({ agent, options, source, schema }, _, signal) => {
      await refresh(signal);
      return AGENTS[agent](folders, options).idea.write(source, schema, signal);
    },
    'prd.write': async ({ agent, options, source, schema }, _, signal) => {
      await refresh(signal);
      return AGENTS[agent](folders, options).prd.write(source, schema, signal);
    },
    'chat.reply': async ({ agent, options, turn }, onTold, signal) => {
      await refresh(signal);
      return AGENTS[agent](folders, options).chat.reply(turn, onTold, signal);
    },
    'build.build': ({ agent, options, turn, schema }, onTold, signal) =>
      inCopy(turn.request, () => AGENTS[agent](folders, options).build.build(turn, schema, onTold, signal)),
    'workspace.open': (opening, _, signal) => inCopy(opening.request, () => workspace.open(opening, signal)),
    'workspace.restore': ({ request }, _, signal) =>
      inCopy(request, () => workspace.restore(request, signal)),
    'workspace.commit': async ({ request, message }, _, signal) => {
      await inCopy(request, () => workspace.commit(request, message, signal));
      return null;
    },
    'workspace.check': ({ request }, _, signal) => inCopy(request, () => workspace.check(request, signal)),
    'workspace.unseen': ({ request, rules }, _, signal) =>
      inCopy(request, () => workspace.unseen(request, rules, signal)),
    'workspace.made': ({ request }, _, signal) => inCopy(request, () => workspace.made(request, signal)),
    'workspace.shot': ({ request, rule }, _, signal) =>
      inCopy(request, () => workspace.shot(request, rule, signal)),
    'workspace.map': ({ request, checked }, _, signal) =>
      inCopy(request, () => workspace.map(request, checked, signal)),
    'workspace.propose': ({ request, checked, text }, _, signal) =>
      inCopy(request, () => workspace.propose(request, checked, text, signal)),
    'workspace.merge': ({ request, checked }, _, signal) =>
      inCopy(request, () => workspace.merge(request, checked, signal)),
    'flags.read': async () => (await flagSourceIn(await miseEnv(folder)).read()) ?? null,
    'metrics.read': async ({ keys }) => (await metricSourceIn(await miseEnv(folder)).read(keys)) ?? null,
    'store.connect': async (key) => {
      await store.connect(key);
      return null;
    },
    'store.apps': () => store.apps(),
    'store.versions': ({ app }) => store.versions(app),
    'store.upload': async (upload, _, signal) => {
      await inOrder(releasing, () => store.upload(upload, signal));
      return null;
    },
    'store.submit': (submission, _, signal) => store.submit(submission, signal),
    'host.connect': async (key) => {
      await host.connect(key);
      return null;
    },
    'host.inspect': (inspecting, _, signal) => inOrder(releasing, () => host.inspect(inspecting, signal)),
    'host.serve': (serving, _, signal) => inOrder(releasing, () => host.serve(serving, signal)),
  };
}
