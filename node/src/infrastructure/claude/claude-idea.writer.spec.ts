import { ClaudeIdeaWriter } from './claude-idea.writer.js';
import { runClaude } from './claude.process.js';

vi.mock('./claude.process.js');

describe('Claude가 정리하는 아이디어', () => {
  it('도구 없이 아이디어와 누가 적은 의견인지를 모두 들려주고, 정해진 모양의 답을 돌려줘요', async () => {
    const summary = { proposal: '보내요.', agreed: [], open: [] };
    vi.mocked(runClaude).mockResolvedValue({
      type: 'result',
      is_error: false,
      session_id: 's',
      structured_output: summary,
    });
    const source = {
      label: '공유',
      body: '사진을 보내고 싶어요.',
      opinions: [{ author: '민지', text: '친구에게만요' }],
    };
    expect(await new ClaudeIdeaWriter('/app').write(source, { type: 'object' })).toEqual(summary);
    const [, options, prompt] = vi.mocked(runClaude).mock.lastCall!;
    expect(options.slice(0, 2)).toEqual(['--tools', '']);
    expect(options.slice(-2)).toEqual(['--json-schema', '{"type":"object"}']);
    for (const told of ['사진을 보내고 싶어요.', '민지', '친구에게만요']) expect(prompt).toContain(told);
  });
});
