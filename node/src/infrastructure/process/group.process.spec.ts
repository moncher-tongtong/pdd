import { spawn } from 'node:child_process';
import { once } from 'node:events';

const SERVER = `
  import { spawnGroup } from '${new URL('group.process.ts', import.meta.url).href}';
  const { signal } = new AbortController();
  spawnGroup('sh', ['-c', 'sleep 60 & echo $!; wait'], '/', signal).stdout.pipe(process.stdout);
`;

describe('따로 묶어 띄운 명령', () => {
  it('서버가 정리할 틈 없이 꺼져도 띄운 명령과 그 명령이 띄운 것까지 함께 꺼져요', async () => {
    const server = spawn(process.execPath, ['--input-type=module', '--eval', SERVER]);
    const [printed] = (await once(server.stdout, 'data')) as [Buffer];
    const pid = Number(printed);
    expect(process.kill(pid, 0)).toBe(true);
    server.kill('SIGKILL');
    await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow('ESRCH'));
  });
});
