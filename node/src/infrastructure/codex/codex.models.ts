import { tmpdir } from 'node:os';
import type { AgentOffer } from '../../features/agent/interfaces/agents.interface.js';
import { LIST_MS } from '../agent/limits.js';
import { spawnGroup } from '../process/group.process.js';
import { readLines } from '../process/lines.process.js';
import { codexCommand, INITIALIZE, MISSING, OWN_TOOLS_ONLY } from './codex.command.js';

interface Listed {
  model: string;
  displayName: string;
  supportedReasoningEfforts: { reasoningEffort: string }[];
  isDefault: boolean;
}

interface Answer {
  id?: string;
  result?: { data: Listed[] };
}

export async function codexModels(): Promise<Omit<AgentOffer, 'blocked'>> {
  const args = ['app-server', ...OWN_TOOLS_ONLY];
  const child = spawnGroup(codexCommand(), args, tmpdir(), AbortSignal.timeout(LIST_MS));
  const send = (message: object): void => void child.stdin.write(`${JSON.stringify(message)}\n`);
  let listed: Listed[] = [];
  const closed = readLines<Answer>(child, MISSING, ({ id, result }) => {
    if (id === 'initialize') {
      send({ method: 'initialized' });
      send({ id: 'model/list', method: 'model/list', params: {} });
    } else if (id === 'model/list') {
      listed = result?.data ?? [];
      child.stdin.end();
    }
  });
  send({ id: 'initialize', method: 'initialize', params: INITIALIZE });
  await closed;
  const effortsOf = (model?: Listed): string[] =>
    model?.supportedReasoningEfforts.map(({ reasoningEffort }) => reasoningEffort) ?? [];
  return {
    efforts: effortsOf(listed.find(({ isDefault }) => isDefault)),
    models: listed.map((found) => ({ id: found.model, name: found.displayName, efforts: effortsOf(found) })),
  };
}
