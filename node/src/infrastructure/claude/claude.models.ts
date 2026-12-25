import { tmpdir } from 'node:os';
import type { AgentOffer } from '../../features/agent/interfaces/agents.interface.js';
import { LIST_MS } from '../agent/limits.js';
import { spawnGroup } from '../process/group.process.js';
import { readLines } from '../process/lines.process.js';
import { COMMON, MISSING, READ_ONLY } from './claude.process.js';

interface Listed {
  value: string;
  displayName: string;
  supportedEffortLevels?: string[];
}

type Said = { type: 'control_response'; response: { response: { models: Listed[] } } } | { type: 'system' };

const ASK = { type: 'control_request', request_id: 'models', request: { subtype: 'initialize' } };

/** Agent SDK의 `supportedModels`처럼 말을 걸지 않고 처음 인사만 해서, 사용량을 쓰지 않아요. */
export async function claudeModels(): Promise<Omit<AgentOffer, 'blocked'>> {
  const options = [...COMMON, ...READ_ONLY, '--input-format', 'stream-json', '--no-session-persistence'];
  const child = spawnGroup('claude', options, tmpdir(), AbortSignal.timeout(LIST_MS));
  let listed: Listed[] = [];
  const closed = readLines<Said>(child, MISSING, (said) => {
    if (said.type === 'control_response') listed = said.response.response.models;
  });
  child.stdin.end(`${JSON.stringify(ASK)}\n`);
  await closed;
  return {
    efforts: listed.find(({ value }) => value === 'default')?.supportedEffortLevels ?? [],
    models: listed
      .filter(({ value }) => value !== 'default')
      .map(({ value, displayName, supportedEffortLevels = [] }) => ({
        id: value,
        name: displayName,
        efforts: supportedEffortLevels,
      })),
  };
}
