import { must } from './command.js';

export type Env = Partial<Record<string, string>>;

const TIMEOUT_MS = 10_000;

/** 앱 저장소의 mise 설정에 적힌 환경 변수예요. 띄운 프로그램이 다른 앱의 환경에서 떴어도 그 앱의 것만 나와요. */
export async function miseEnv(app: string, signal?: AbortSignal): Promise<Env> {
  const ended = AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(TIMEOUT_MS)]);
  return JSON.parse(await must(['mise', 'env', '--json'], app, ended)) as Env;
}
