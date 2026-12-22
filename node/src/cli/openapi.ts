import { parseArgs } from 'node:util';

export async function openapi(args: string[]): Promise<number> {
  parseArgs({ args });
  const command = await import('../commands/openapi.command.js');
  console.log(JSON.stringify(await command.openapi(), null, 2));
  return 0;
}
