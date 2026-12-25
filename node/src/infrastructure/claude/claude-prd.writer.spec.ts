import type { PrdSource } from '../../features/request-prd/interfaces/prd-writer.interface.js';
import { FROM_IDEA } from '../../../test/base.js';
import { ClaudePrdWriter } from './claude-prd.writer.js';
import { runClaude } from './claude.process.js';

vi.mock('./claude.process.js');

const SOURCE: PrdSource = {
  request: {
    id: 'a',
    label: '공유',
    idea: '사진을 보내고 싶어요.',
    deployNow: true,
    ...FROM_IDEA,
    createdAt: 1,
  },
  messages: [{ author: 'person', text: '친구요' }],
  policies: [{ id: 'business', label: '비즈니스', when: '돈을 받는 것', needs: [] }],
  lines: [],
  rules: [{ id: 'one-friend', text: '한 명에게만 보내요.' }],
  products: [{ id: 'share', line: 'photo', label: '나누기', problem: '혼자만 봐요.' }],
};

describe('Claude가 옮겨 적는 PRD', () => {
  it('도구 없이 정해진 모양으로만 답하게 하고 그 답을 그대로 돌려줘요', async () => {
    vi.mocked(runClaude).mockResolvedValue({
      type: 'result',
      is_error: false,
      session_id: 's',
      structured_output: { open: [] },
    });
    expect(await new ClaudePrdWriter('/app', { guides: [] }).write(SOURCE, { type: 'object' })).toEqual({
      open: [],
    });
    const [app, , args, prompt] = vi.mocked(runClaude).mock.lastCall!;
    expect(app).toBe('/app');
    expect(args.slice(0, 2)).toEqual(['--tools', '']);
    expect(args.slice(-2)).toEqual(['--json-schema', '{"type":"object"}']);
    for (const told of [
      '사진을 보내고 싶어요.',
      '친구요',
      '혼자만 봐요.',
      '한 명에게만 보내요.',
      '돈을 받는 것',
    ])
      expect(prompt).toContain(told);
  });
});
