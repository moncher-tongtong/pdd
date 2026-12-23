import { IdeaWriter } from '../../features/idea/interfaces/idea-writer.interface.js';
import type { IdeaSource } from '../../features/idea/interfaces/idea-writer.interface.js';
import { IDEA_ROLE, ideaPrompt } from '../agent/idea.prompt.js';
import { ANSWER_MS } from '../agent/limits.js';
import { runCodex, WRITING } from './codex.process.js';

export class CodexIdeaWriter extends IdeaWriter {
  constructor(private readonly app: string) {
    super();
  }

  async write(source: IdeaSource, schema: object): Promise<unknown> {
    const prompt = `${IDEA_ROLE}\n\n${ideaPrompt(source)}`;
    const { answer } = await runCodex(
      { folder: this.app, prompt, schema, options: WRITING },
      AbortSignal.timeout(ANSWER_MS),
    );
    return answer;
  }
}
