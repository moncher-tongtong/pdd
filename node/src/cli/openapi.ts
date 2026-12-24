import { parseArgs } from 'node:util';

export async function openapi(args: string[]): Promise<number> {
  const { values } = parseArgs({ args, options: { server: { type: 'boolean' } } });
  const command = await import('../commands/openapi.command.js');
  console.log(JSON.stringify(await command.openapi(values.server ? 'server' : 'project'), null, 2));
  return 0;
}
