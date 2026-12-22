import { parseArgs } from 'node:util';

export async function serve(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: { port: { type: 'string', default: '3000' }, host: { type: 'string', default: '127.0.0.1' } },
  });
  const command = await import('../commands/serve.command.js');
  await command.serve(Number(values.port), values.host);
  return 0;
}
