import { fakeCodex } from '../../../test/fake-codex.js';
import { codexCommand } from './codex.command.js';

describe('Codex를 찾는 차례', () => {
  it('터미널에 깐 것을 먼저 쓰고, 없으면 ChatGPT 앱에 든 것을 써요', () => {
    const codex = fakeCodex();
    codex.say('');
    expect(codexCommand()).toBe('codex');
    vi.stubEnv('PATH', '/usr/bin');
    expect(codexCommand()).toBe('/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex');
    codex.remove();
  });
});
