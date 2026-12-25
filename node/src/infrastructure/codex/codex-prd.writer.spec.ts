import { FROM_IDEA } from '../../../test/base.js';
import { fakeCodex, recorded } from '../../../test/fake-codex.js';
import type { FakeCodex } from '../../../test/fake-codex.js';
import { PRD_SPECS } from '../../features/request-prd/constants/request-prd.constant.js';
import type { PrdSource } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { jsonSchema, shapeErrors } from '../../utils/shape.util.js';
import { CodexPrdWriter } from './codex-prd.writer.js';

const SOURCE: PrdSource = {
  request: { id: 'a', label: '알림', idea: '물을 안 마셔요.', deployNow: true, ...FROM_IDEA, createdAt: 1 },
  messages: [{ author: 'person', text: '두 시간마다요' }],
  lines: [],
  rules: [],
  products: [],
  policies: [],
};

describe('Codex가 적는 PRD', () => {
  let codex: FakeCodex;
  beforeEach(() => {
    codex = fakeCodex();
    codex.say(recorded('prd'));
  });
  afterEach(() => codex.remove());
  const write = (): Promise<unknown> =>
    new CodexPrdWriter(codex.folder, { model: 'gpt', effort: 'high', guides: ['짧게 적어요.'] }).write(
      SOURCE,
      jsonSchema(PRD_SPECS, 'prd'),
    );

  it('비운 칸을 걷어 낸 답이 PRD의 규격에 맞아요', async () => {
    const prd = await write();
    expect(shapeErrors(prd, PRD_SPECS, 'prd', '$')).toEqual([]);
    expect(prd).toMatchObject({ product: { id: 'water-reminder' }, asks: [{ topic: 'business' }] });
    expect(prd).not.toHaveProperty('line');
  });

  it('고른 모델과 깊이로 적고, 항상 지킬 것은 맨 뒤에 알려요', async () => {
    await write();
    expect(codex.received('args')).toContain('-c model="gpt" -c model_reasoning_effort="high"');
    expect(codex.received('stdin')).toMatch(/두 시간마다요[^]*짧게 적어요\.$/);
  });

  it('개인 설정과 도구 없이 받은 글만 읽게 하고, 나눈 말을 남기지 않아요', async () => {
    await write();
    for (const option of ['--ignore-user-config', '-s read-only', '--ephemeral', '--disable shell_tool'])
      expect(codex.received('args')).toContain(option);
    for (const told of ['정한 것을 PRD에 반영해요', '두 시간마다요'])
      expect(codex.received('stdin')).toContain(told);
    expect(JSON.parse(codex.received('schema'))).toMatchObject({
      required: Object.keys(PRD_SPECS.prd),
    });
  });
});
