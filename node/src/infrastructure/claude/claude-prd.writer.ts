import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { PrdWriter } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import type { PrdSource } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { PRD_ROLE, prdPrompt } from '../agent/prd.prompt.js';
import { runClaude } from './claude.process.js';

/** 도구 없이 받은 글만 읽고 정해진 모양의 JSON으로 답하게 해요. */
export class ClaudePrdWriter extends PrdWriter {
  constructor(
    private readonly app: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async write(source: PrdSource, schema: object, signal?: AbortSignal): Promise<unknown> {
    const args = ['--tools', '', '--append-system-prompt', PRD_ROLE, '--json-schema', JSON.stringify(schema)];
    const { structured_output } = await runClaude(
      this.app,
      this.options,
      args,
      prdPrompt(source),
      undefined,
      signal,
    );
    return structured_output;
  }
}
