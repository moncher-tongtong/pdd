import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';
import type { CallKind } from '../../../runner/runner.contract.js';

/** 이보다 오래된 앱과 러너는 받지 않아요. */
export const OLDEST_VERSION = '0.0.4';

/** 시킬 것이 없을 때 Mac이 물은 것을 붙잡고 있는 시간이에요. */
export const HOLD_MILLISECONDS = 25_000;

/** Mac이 마지막으로 물은 뒤 켜져 있다고 보는 시간이에요. */
export const ONLINE_MILLISECONDS = 40_000;

/** Mac이 꺼져 있으면 켜질 때까지 기다리는지예요. 사람이 답을 보고 있는 일은 몇 시간 뒤의 답이 쓸모없어서 기다리지 않아요. */
export const WAITS: Record<CallKind, boolean> = {
  'agent.blocked': false,
  'idea.write': false,
  'prd.write': false,
  'chat.reply': false,
  'build.build': true,
  'workspace.open': true,
  'workspace.restore': true,
  'workspace.commit': true,
  'workspace.check': true,
  'workspace.unseen': true,
  'workspace.made': true,
  'workspace.shot': true,
  'workspace.map': true,
  'workspace.propose': true,
  'workspace.merge': true,
  'flags.read': false,
  'metrics.read': false,
  'store.connect': false,
  'store.apps': false,
  'store.versions': false,
  'store.upload': true,
  'store.submit': true,
  'host.connect': false,
  'host.inspect': true,
  'host.serve': true,
};

export const RUNNER_SPECS: Specs = {
  runner: { name: text },
  project: { workspace: text, name: text, runner: text },
  link: { runner: text },
};
