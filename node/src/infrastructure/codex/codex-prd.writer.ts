import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { PrdWriter } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import type { PrdSource } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { PRD_ROLE, prdPrompt } from '../agent/prd.prompt.js';
import { answering } from '../agent/limits.js';
import { runCodex, WRITING } from './codex.process.js';

export class CodexPrdWriter extends PrdWriter {
  constructor(
    private readonly app: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async write(source: PrdSource, schema: object, signal?: AbortSignal): Promise<unknown> {
    const prompt = `${PRD_ROLE}\n\n${prdPrompt(source)}`;
    const { answer } = await runCodex(
      { folder: this.app, prompt, schema, options: this.options, args: WRITING },
      answering(signal),
    );
    return answer;
  }
}
