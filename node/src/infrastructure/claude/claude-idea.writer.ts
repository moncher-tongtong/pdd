import { IdeaWriter } from '../../features/idea/interfaces/idea-writer.interface.js';
import type { IdeaSource } from '../../features/idea/interfaces/idea-writer.interface.js';
import { runClaude } from './claude.process.js';

const ROLE = `\
한 아이디어를 두고 사람들이 적은 의견을 정리해요. 처음 보는 사람이 이것만 읽고 무엇을 하자는 것인지, 어디까지 의견이 모였는지 알 수 있어야 해요.

- 사람들이 적은 것만 정리해요. 해결 방법이나 까닭을 새로 지어내지 않아요.
- \`place\`가 있으면 앱 지도의 그 자리를 두고 적은 아이디어예요. 어디에 대한 것인지 드러나게 정리해요.
- 나중에 적은 의견이 앞의 것을 바꾸면 나중 것을 따라요. 만나서 정했다고 적은 것은 모두가 정한 것으로 봐요.
- \`problem\`: 지금 무엇이 불편한지 한 문장. 적은 사람이 없으면 빼요.
- \`proposal\`: 무엇을 하자는 것인지 한두 문장
- \`effect\`: 하면 무엇이 달라질 거라고 보는지 한 문장. 적은 사람이 없으면 빼요.
- \`agreed\`: 반대 없이 정해진 것을 하나에 하나씩. \`proposal\`에 쓴 말은 되풀이하지 않아요.
- \`open\`: 의견이 갈리면 누가 무엇을 말했는지, 물었지만 답이 없으면 무엇을 정해야 하는지. 스스로 떠올린 물음은 적지 않아요.
- 한국어 해요체로 짧게 적어요.`;

/** 도구 없이 받은 글만 읽고 정해진 모양의 JSON으로 답하게 해요. */
export class ClaudeIdeaWriter extends IdeaWriter {
  constructor(private readonly app: string) {
    super();
  }

  async write(source: IdeaSource, schema: object): Promise<unknown> {
    const options = ['--tools', '', '--append-system-prompt', ROLE, '--json-schema', JSON.stringify(schema)];
    const prompt = `아이디어와 모인 의견이에요. 정리해요.\n\n${JSON.stringify(source, null, 2)}`;
    const { structured_output } = await runClaude(this.app, options, prompt);
    return structured_output;
  }
}
