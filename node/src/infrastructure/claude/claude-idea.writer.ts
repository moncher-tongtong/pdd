import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { IdeaWriter } from '../../features/idea/interfaces/idea-writer.interface.js';
import type { IdeaSource } from '../../features/idea/interfaces/idea-writer.interface.js';
import { IDEA_ROLE, ideaPrompt } from '../agent/idea.prompt.js';
import { runClaude } from './claude.process.js';

/** 도구 없이 받은 글만 읽고 정해진 모양의 JSON으로 답하게 해요. */
export class ClaudeIdeaWriter extends IdeaWriter {
  constructor(
    private readonly app: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async write(source: IdeaSource, schema: object, signal?: AbortSignal): Promise<unknown> {
    const args = [
      '--tools',
      '',
      '--append-system-prompt',
      IDEA_ROLE,
      '--json-schema',
      JSON.stringify(schema),
    ];
    const { structured_output } = await runClaude(
      this.app,
      this.options,
      args,
      ideaPrompt(source),
      undefined,
      signal,
    );
    return structured_output;
  }
}
