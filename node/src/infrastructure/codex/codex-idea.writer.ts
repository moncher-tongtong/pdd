import type { AgentOptions } from '../../features/agent/interfaces/agents.interface.js';
import { IdeaWriter } from '../../features/idea/interfaces/idea-writer.interface.js';
import type { IdeaSource } from '../../features/idea/interfaces/idea-writer.interface.js';
import { IDEA_ROLE, ideaPrompt } from '../agent/idea.prompt.js';
import { answering } from '../agent/limits.js';
import { runCodex, WRITING } from './codex.process.js';

export class CodexIdeaWriter extends IdeaWriter {
  constructor(
    private readonly app: string,
    private readonly options: AgentOptions,
  ) {
    super();
  }

  async write(source: IdeaSource, schema: object, signal?: AbortSignal): Promise<unknown> {
    const prompt = `${IDEA_ROLE}\n\n${ideaPrompt(source)}`;
    const { answer } = await runCodex(
      { folder: this.app, prompt, schema, options: this.options, args: WRITING },
      answering(signal),
    );
    return answer;
  }
}
