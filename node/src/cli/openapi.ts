import { parseArgs } from 'node:util';

export async function openapi(args: string[]): Promise<number> {
  const { values } = parseArgs({
    args,
    options: { server: { type: 'boolean' }, admin: { type: 'boolean' } },
  });
  const command = await import('../commands/openapi.command.js');
  const of = values.admin ? 'admin' : values.server ? 'server' : 'project';
  console.log(JSON.stringify(await command.openapi(of), null, 2));
  return 0;
}
