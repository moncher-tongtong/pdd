import { ClaudeIdeaWriter } from './claude-idea.writer.js';
import { runClaude } from './claude.process.js';

vi.mock('./claude.process.js');

describe('Claude가 정리하는 아이디어', () => {
  it('도구 없이 아이디어를 들려주고, 정해진 모양의 답을 돌려줘요', async () => {
    const summary = { proposal: '보내요.' };
    vi.mocked(runClaude).mockResolvedValue({
      type: 'result',
      is_error: false,
      session_id: 's',
      structured_output: summary,
    });
    const source = { label: '공유', body: '사진을 보내고 싶어요.' };
    expect(await new ClaudeIdeaWriter('/app', { guides: [] }).write(source, { type: 'object' })).toEqual(
      summary,
    );
    const [, , args, prompt] = vi.mocked(runClaude).mock.lastCall!;
    expect(args.slice(0, 2)).toEqual(['--tools', '']);
    expect(args.slice(-2)).toEqual(['--json-schema', '{"type":"object"}']);
    expect(prompt).toContain('사진을 보내고 싶어요.');
  });
});
