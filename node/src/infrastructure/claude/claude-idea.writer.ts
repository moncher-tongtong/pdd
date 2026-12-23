import { IdeaWriter } from '../../features/idea/interfaces/idea-writer.interface.js';
import type { IdeaSource } from '../../features/idea/interfaces/idea-writer.interface.js';
import { runClaude } from './claude.process.js';

const ROLE = `\
한 사람이 떠올린 아이디어를 정리해요. 처음 보는 사람이 이것만 읽고 무엇을 하자는 것인지 알 수 있어야 해요.

- 적힌 것만 정리해요. 해결 방법이나 까닭을 새로 지어내지 않아요.
- \`place\`가 있으면 앱 지도의 그 자리를 두고 적은 아이디어예요. 어디에 대한 것인지 드러나게 정리해요.
- \`problem\`: 지금 무엇이 불편한지 한 문장. 적혀 있지 않으면 빼요.
- \`proposal\`: 무엇을 하자는 것인지 한두 문장
- \`effect\`: 하면 무엇이 달라질 거라고 보는지 한 문장. 적혀 있지 않으면 빼요.
- 한국어 해요체로 짧게 적어요.`;

/** 도구 없이 받은 글만 읽고 정해진 모양의 JSON으로 답하게 해요. */
export class ClaudeIdeaWriter extends IdeaWriter {
  constructor(private readonly app: string) {
    super();
  }

  async write(source: IdeaSource, schema: object): Promise<unknown> {
    const options = ['--tools', '', '--append-system-prompt', ROLE, '--json-schema', JSON.stringify(schema)];
    const prompt = `아이디어예요. 정리해요.\n\n${JSON.stringify(source, null, 2)}`;
    const { structured_output } = await runClaude(this.app, options, prompt);
    return structured_output;
  }
}
