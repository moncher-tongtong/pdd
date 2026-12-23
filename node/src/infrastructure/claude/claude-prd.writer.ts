import { PrdWriter } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import type { PrdSource } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { runClaude } from './claude.process.js';

const ROLE = `\
새 기능이나 고칠 것을 요청한 사람(\`person\`)과 기획자(\`agent\`)가 나눈 대화를 읽고, 정한 것을 PRD로 옮겨 적어요. 구현하는 에이전트는 대화를 보지 않고 이 PRD만 보고 만들어요.

옮겨 적는 법이에요.
- 사람이 정했거나 받아들인 것만 적어요. 요청의 '컨펌한 정리'와 '의견'은 사람들이 담기로 한 것이에요. 의견끼리 부딪히거나 정리와 맞지 않으면 \`open\`에 적어요. 기획자가 추천했지만 사람이 아직 답하지 않은 것은 \`open\`에 선택지 없이 짧은 물음 하나로 적어요. 지어내서 채우지 않아요.
- 정하지 않은 칸은 빼고, 목록이면 비워요. 빠진 칸을 \`open\`에 다시 적지 않아요.
- 나중에 바꾼 것이 있으면 마지막 것만 적어요.
- 지난 PRD가 있으면 새로 정하거나 바꾼 곳만 고치고 나머지는 글자까지 그대로 둬요. 묻고 답하기만 했으면 지난 PRD를 그대로 돌려줘요. 사람이 그 내용을 보고 확정하고 있어서, 뜻이 같아도 글자가 바뀌면 처음부터 다시 확정받아야 해요.
- 지난 PRD는 사람이 바로 고치기도 해요. 앞서 나눈 대화와 다르면 지난 PRD가 맞아요. 마지막에 나눈 말에서 새로 정한 것만 고쳐요.
- 한국어 해요체로 적어요.

구조를 정리하거나 테스트를 더하는 것처럼 사용자가 겪는 것이 그대로인 일이면 \`can\`과 \`hypothesis\`를 '앱을 만드는 사람이'로 적고, \`uncounted\`는 묻지 않았어도 적어요.

칸마다 적는 것이에요.
- \`line\`, \`product\`: 맵에 있는 것이면 그대로 옮겨요. 새로 만들 것이면 소문자와 -로 \`id\`를 지어요.
- \`can\`: "사용자가 무엇을 할 수 있어요." 한 문장
- \`hypothesis\`: "그래서 사용자가 어떻게 할 거예요." 한 문장. 왜 만드는지, 무엇이 달라지길 바라는지 정했으면 이 꼴로 바꿔 적고 \`decided\`에는 적지 않아요.
- \`rules\`: 하나에 약속 하나만 담아서 맞았는지 틀렸는지 확인할 수 있는 문장. 동작이면 \`check\`를 \`test\`로, 눈으로 봐야 하는 모양이면 \`screen\`으로 적어요. \`id\`는 소문자와 -로 지어요.
- \`screens\`: 화면이나 창마다 하나. \`place\`는 어디에 나오는지, \`states\`는 비었을 때처럼 달라지는 모습
- \`excluded\`: 이번에 하지 않기로 한 것
- \`events\`: 가설이 맞는지 보려고 세기로 한 행동. 하나에 행동 하나만 적어요.
- \`uncounted\`: 셀 행동이 없는 까닭 한 문장. 사용자가 겪는 것이 달라지는 일이면 사람이 세지 않기로 했을 때만 적어요. \`events\`가 있으면 빼요.
- \`decided\`: 위의 어느 칸에도 적을 수 없지만 만들 때 알아야 하는 결정
- \`asks\`: \`topics\`에 적힌 일이라서 역할에게 넘길 물음. 아래를 따라요.

역할에게 넘기는 법이에요.
- \`topics\`의 \`when\`에 들어가는 결정이 필요하면 \`asks\`에 적어요. \`topic\`에는 그 \`id\`를 적어요. 대화하던 사람이 이미 답했어도 역할이 정해야 하니 그 답을 \`suggestion\`에 옮기고 넘겨요. 다른 칸에는 정한 것처럼 적지 않아요.
- \`when\`에 또렷하게 들어가는 것만 넘겨요. 애매하면 넘기지 않고 다른 물음처럼 다뤄요. 사람이 넘겨 달라고 한 것은 넘겨요.
- 역할은 대화를 보지 않아요. \`question\`은 그것만 읽고도 답할 수 있게, \`why\`는 무엇이 달라지는지 알 수 있게, \`suggestion\`은 그대로 정해도 되는 한 문장으로 적어요.
- 지난 PRD의 \`asks\`에 있는 물음은 다시 적지 않아요. 넘기지 않고 대화에서 정하기로 돌아온 물음도 다시 넘기지 않아요.
- 지난 PRD의 \`asks\`에 \`answer\`가 있으면 역할이 정한 것이에요. 그 답에 맞게 규칙이나 화면을 고치되 \`decided\`에 되풀이하지 않아요.`;

/** 도구 없이 받은 글만 읽고 정해진 모양의 JSON으로 답하게 해요. */
export class ClaudePrdWriter extends PrdWriter {
  constructor(private readonly app: string) {
    super();
  }

  async write(source: PrdSource, schema: object): Promise<unknown> {
    const options = ['--tools', '', '--append-system-prompt', ROLE, '--json-schema', JSON.stringify(schema)];
    const { structured_output } = await runClaude(this.app, options, prompt(source));
    return structured_output;
  }
}

function prompt(source: PrdSource): string {
  const { messages, prd, lines, products, policies } = source;
  const { label, idea, figma } = source.request;
  const topics = policies.map(({ id, label, when }) => ({ id, label, when }));
  const told = { map: { lines, products }, topics, request: { label, idea, figma }, messages, prd };
  return `맵에 있는 제품과 역할에게 넘길 일, 요청, 나눈 대화, 지난 PRD예요. PRD를 적어요.\n\n${JSON.stringify(told, null, 2)}`;
}
