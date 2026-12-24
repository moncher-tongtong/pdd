import { parseArgs } from 'node:util';

export async function invite(args: string[]): Promise<number> {
  parseArgs({ args });
  const command = await import('../commands/invite.command.js');
  const code = await command.invite();
  if (code) console.log(code);
  else console.error('아직 계정이 없어요. 서버를 띄운 컴퓨터에서 열면 초대 코드 없이 만들어요.');
  return code ? 0 : 1;
}
