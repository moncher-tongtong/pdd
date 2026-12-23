import { parseArgs } from 'node:util';

export async function invite(args: string[]): Promise<number> {
  parseArgs({ args });
  const command = await import('../commands/invite.command.js');
  console.log(await command.invite());
  return 0;
}
