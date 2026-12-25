import type { AgentId } from '../features/agent/entities/agent.entity.js';
import type { AgentOffer, Assignment } from '../features/agent/interfaces/agents.interface.js';
import type { EventMetrics } from '../features/event-metric/interfaces/metric-source.interface.js';
import type { IdeaSource } from '../features/idea/interfaces/idea-writer.interface.js';
import type { RemoteFlagState } from '../features/remote-flag/interfaces/flag-source.interface.js';
import type { StoreApp, StoreVersion } from '../features/release/entities/release.entity.js';
import type {
  HostKey,
  Inspected,
  Inspecting,
  Serving,
} from '../features/release/interfaces/app-host.interface.js';
import type {
  StoreKey,
  Submission,
  Submitted,
  Upload,
} from '../features/release/interfaces/app-store.interface.js';
import type { BuildStep } from '../features/request-build/entities/request-build.entity.js';
import type {
  AppWorkspace,
  Opening,
  PullText,
} from '../features/request-build/interfaces/app-workspace.interface.js';
import type { BuildTurn } from '../features/request-build/interfaces/build-agent.interface.js';
import type { ChatTurn } from '../features/request-chat/interfaces/chat-agent.interface.js';
import type { PrdSource } from '../features/request-prd/interfaces/prd-writer.interface.js';

/** 묻는 것과, 하는 동안 알리는 것과, 답이에요. 모두 JSON으로 보낼 수 있어야 해요. */
interface Exchange<Ask, Answer, Told = never> {
  ask: Ask;
  told: Told;
  answer: Answer;
}

type Workspace<Method extends keyof AppWorkspace, Rest = unknown> = Exchange<
  { request: string } & Rest,
  Awaited<ReturnType<AppWorkspace[Method]>>
>;

/**
 * 서버가 프로젝트를 맡은 Mac에 시킬 수 있는 일의 전부예요.
 *
 * 명령, 경로, git 주소를 받는 일은 두지 않아요. 서버를 빼앗겨도 시킬 수 있는 일이 여기에서 늘어나지 않아야 해요.
 */
export interface Calls {
  'agent.offer': Exchange<{ agent: AgentId }, AgentOffer>;
  /** `schema`에 맞는지는 서버가 다시 봐요. */
  'idea.write': Exchange<Assignment & { source: IdeaSource; schema: object }, unknown>;
  'prd.write': Exchange<Assignment & { source: PrdSource; schema: object }, unknown>;
  /** 알릴 때마다 지금까지 쓴 것을 처음부터 모두 보내요. */
  'chat.reply': Exchange<Assignment & { turn: ChatTurn }, { text: string; session: string }, string>;
  /** `outcome`이 `schema`에 맞는지는 서버가 다시 봐요. */
  'build.build': Exchange<
    Assignment & { turn: BuildTurn; schema: object },
    { outcome: unknown; session: string },
    Omit<BuildStep, 'at'>
  >;
  'workspace.open': Workspace<'open', Opening>;
  'workspace.restore': Workspace<'restore'>;
  'workspace.commit': Exchange<{ request: string; message: string }, null>;
  'workspace.check': Workspace<'check'>;
  'workspace.unseen': Workspace<'unseen', { rules: string[] }>;
  'workspace.made': Workspace<'made'>;
  'workspace.shot': Workspace<'shot', { rule: string }>;
  'workspace.map': Workspace<'map', { checked: string }>;
  /** 답은 PR의 주소예요. */
  'workspace.propose': Workspace<'propose', { checked: string; text: PullText }>;
  'workspace.merge': Workspace<'merge', { checked: string }>;
  /** 원격을 잇지 않았으면 `null`이에요. */
  'flags.read': Exchange<Record<string, never>, Record<string, RemoteFlagState> | null>;
  'metrics.read': Exchange<{ keys: string[] }, EventMetrics | null>;
  'store.connect': Exchange<StoreKey, null>;
  'store.apps': Exchange<Record<string, never>, StoreApp[]>;
  'store.versions': Exchange<{ app: string }, StoreVersion[]>;
  'store.upload': Exchange<Upload, null>;
  'store.submit': Exchange<Submission, Submitted>;
  'host.connect': Exchange<HostKey, null>;
  'host.inspect': Exchange<Inspecting, Inspected>;
  /** 답은 띄운 서버의 주소예요. */
  'host.serve': Exchange<Serving, string>;
}

export type CallKind = keyof Calls;

export interface Call<Kind extends CallKind = CallKind> {
  id: string;
  project: string;
  kind: Kind;
  ask: Calls[Kind]['ask'];
}

/** Mac이 할 일이 있는지 물으면서 알리는 것이에요. */
export interface TurnReport {
  /**
   * 이 Mac이 맡은 프로젝트예요. `copies`는 사본이 남아 있는 요청의 id예요. `repository`는 앱의 GitHub 저장소이고, GitHub에
   * 없으면 `null`, 폴더가 없어져서 모르면 없어요.
   */
  projects: { id: string; problem?: string; copies: string[]; repository?: string | null }[];
  /** 하고 있거나, 했지만 서버가 답을 받았는지 모르는 일이에요. */
  holding: string[];
}

export interface Turn {
  /** 이미 하고 있는 일이 다시 와도 돼요. */
  start: Call[];
  stop: string[];
  /**
   * 요청을 지웠거나 합쳐서 지울 사본이에요. `removedAt`은 요청을 지운 때를 1970년부터 센 초이고, 없으면 합친 요청이에요.
   *
   * 서버를 백업으로 되돌렸으면 그 뒤에 만든 것을 서버가 몰라요. 그런 것이 있는 사본은 Mac이 지우지 않아요.
   */
  drop: { project: string; request: string; removedAt?: number }[];
}

/** 받았으면 204로, 서버가 모르는 일이면 410으로 답해요. 같은 것이 다시 와도 받아요. */
export interface CallReport {
  /** `told`의 첫 번째가 이 일에서 몇 번째로 알리는 것인지예요. 0부터 세요. */
  from: number;
  told: unknown[];
  end?: { answer: unknown } | { problem: string };
}

/** 일마다 맡은 곳이에요. 빠뜨리면 컴파일되지 않아요. */
export type Handlers = {
  [Kind in CallKind]: (
    ask: Calls[Kind]['ask'],
    onTold: (told: Calls[Kind]['told']) => void,
    signal: AbortSignal,
  ) => Promise<Calls[Kind]['answer']>;
};
