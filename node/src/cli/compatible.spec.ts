import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compatible } from './compatible.js';

describe('pdd compatible', () => {
  it('깨지는 곳이 있으면 모두 적고 실패해요', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'pdd-compatible-'));
    const document = (paths: object): string => JSON.stringify({ components: { schemas: {} }, paths });
    const [before, after] = ['before.json', 'after.json'].map((name) => join(folder, name));
    writeFileSync(before, document({ '/hello': { get: { responses: {} } } }));
    writeFileSync(after, document({}));
    const said = vi.spyOn(console, 'error').mockReturnValue();
    expect(await compatible([before, before])).toBe(0);
    expect(said).not.toHaveBeenCalled();
    expect(await compatible([before, after])).toBe(1);
    expect(said.mock.calls.flat().join('\n')).toContain('GET /hello');
    expect(await compatible([before])).toBe(2);
  });
});
