import type { State } from './types';

export const STATE_ORDER: readonly State[] = ['fail', 'unknown', 'none', 'pass', 'screen'];

export function worst(states: State[]): State | undefined {
  return states.length
    ? STATE_ORDER[Math.min(...states.map((state) => STATE_ORDER.indexOf(state)))]
    : undefined;
}
