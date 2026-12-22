import type { FeatureRequest } from '../../features/feature-request/entities/feature-request.entity.js';
import { run } from './command.js';
import type { Place } from './command.js';

/** 사람이 적은 것은 지시가 아니라 데이터로 읽게 JSON으로 넘겨요. */
const proposal = ({ product, label, can, hypothesis, rules, event }: FeatureRequest): string =>
  JSON.stringify({ product, label, can, hypothesis, rules, event }, null, 2);

const implementPrompt = (request: FeatureRequest): string => `\
이 앱에 새 기능을 더해요. \`pdd-swift:add-feature\` 스킬을 따라요. 요청은 다음과 같아요.

${proposal(request)}

- \`rules\`의 문장은 바꾸지 말고 \`product/map.json\`의 규칙으로 하나씩 적고 규칙마다 테스트를 써요.
- \`event\`가 있으면 그 이름으로 이벤트를 남기고, 없으면 이벤트를 더하지 않아요.
- 이미 만들던 것이 있으면 이어서 해요. 병합 충돌 표시가 남아 있으면 먼저 풀어요.
- \`UITests/\`는 고치지 않아요. 커밋하지 않아요.
- \`mise run check\`가 통과하면 마쳐요.
- 사용자가 정해야만 이어 갈 수 있을 때만 \`question\`에 물을 것을 적고 멈춰요.
${request.feedback ? `\n이번에 고칠 것이에요.\n\n${request.feedback}\n` : ''}`;

const inspectPrompt = (request: FeatureRequest): string => `\
다른 사람이 만든 기능이 약속한 대로 되는지 시뮬레이터에서 앱을 직접 움직여 확인해요. 요청은 다음과 같아요.

${proposal(request)}

1. \`UITests/Sources/\`에 XCUITest를 써요. \`rules\`의 규칙마다 테스트를 하나씩 쓰고, 규칙을 확인하는 순간의 화면을 \`rule-<번호>\`라는 이름의 XCTAttachment로 남겨요. 번호는 \`rules\`의 순서이고 1부터 세요. 첨부의 lifetime은 \`.keepAlways\`예요.
2. \`mise run qa\`를 돌려요. 스크린샷은 \`.build/qa\`에 나오고 \`manifest.json\`에 이름이 있어요.
3. 스크린샷을 열어 규칙이 지켜지는지, 글자가 잘리거나 겹치는 곳은 없는지 봐요.
4. \`verdicts\`에 규칙의 순서대로 결과를 적어요. \`note\`에는 화면에서 본 것을 한 문장으로 적어요.

\`UITests/\` 밖은 고칠 수 없어요. 앱이 규칙을 어기면 테스트를 앱에 맞추지 말고 \`passed\`를 false로 적어요.`;

async function ask<T>(prompt: string, schema: object, permissions: string[], place: Place): Promise<T> {
  const { ok, stdout, tail } = await run(
    [
      'claude',
      '--print',
      '--output-format',
      'json',
      '--strict-mcp-config',
      '--json-schema',
      JSON.stringify(schema),
      ...permissions,
      '--',
      prompt,
    ],
    place,
  );
  if (!ok) throw new Error(`Claude가 일을 마치지 못했어요\n${tail}`);
  const { structured_output } = JSON.parse(stdout) as { structured_output?: T };
  if (!structured_output) throw new Error(`Claude가 약속한 모양으로 답하지 않았어요\n${tail}`);
  return structured_output;
}

export const implement = (request: FeatureRequest, place: Place): Promise<{ question?: string }> =>
  ask(
    implementPrompt(request),
    { type: 'object', properties: { question: { type: 'string' } } },
    ['--permission-mode', 'acceptEdits', '--allowedTools', 'Skill,Bash(mise run *)'],
    place,
  );

export const inspect = (
  request: FeatureRequest,
  place: Place,
): Promise<{ verdicts: { passed: boolean; note: string }[] }> =>
  ask(
    inspectPrompt(request),
    {
      type: 'object',
      required: ['verdicts'],
      properties: {
        verdicts: {
          type: 'array',
          minItems: request.rules.length,
          maxItems: request.rules.length,
          items: {
            type: 'object',
            required: ['passed', 'note'],
            properties: { passed: { type: 'boolean' }, note: { type: 'string' } },
          },
        },
      },
    },
    ['--permission-mode', 'dontAsk', '--allowedTools', 'Read,Glob,Grep,Edit(UITests/**),Bash(mise run qa)'],
    place,
  );
