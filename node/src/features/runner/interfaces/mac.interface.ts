import type { Observable } from 'rxjs';
import type { CallKind, Calls } from '../../../runner/runner.contract.js';
import type { Runner } from '../entities/runner.entity.js';

export interface LinkedMac extends Runner {
  /** 지금 일을 받을 수 있게 켜져 있는지예요. */
  online: boolean;
  /** 켜져 있지만 이 프로젝트의 일을 하거나 맵을 보내지 못하는 까닭이에요. */
  problem?: string;
}

/**
 * 프로젝트마다 이은 Mac이에요. 앱의 코드가 있어야 하는 일은 모두 여기에 시켜요.
 *
 * `person`을 주면 그 사람이 시킨 일을 할 Mac이에요. 앱이 GitHub에 있으면 그 사람의 Mac이고, 아니면 프로젝트의 Mac이에요.
 */
export abstract class Mac {
  /** 이은 Mac이 바뀌거나 켜지고 꺼지면 그 프로젝트의 id를 알려요. */
  abstract readonly changes: Observable<string>;
  abstract linked(project: string, person?: string): LinkedMac | undefined;
  /** 지금 일을 시킬 수 없는 까닭이에요. */
  abstract away(project: string, person?: string): string | undefined;
  /**
   * 기다릴 수 있는 일은 Mac이 켜질 때까지 기다리고, 나머지는 `away`의 까닭으로 바로 던져요.
   *
   * `signal`이 오면 Mac이 정말 멈춘 뒤에 던져요. 꺼져 있으면 바로 던져요. Mac이 하던 일을 놓쳤거나 그 Mac이 더 맡지 않게 됐으면 `LostCall`을 던져요.
   */
  abstract call<Kind extends CallKind>(
    project: string,
    kind: Kind,
    ask: Calls[Kind]['ask'],
    options?: { person?: string; signal?: AbortSignal; onTold?: (told: Calls[Kind]['told']) => void },
  ): Promise<Calls[Kind]['answer']>;
}

/** Mac의 id는 그 사람의 것끼리만 달라서, 누구의 것인지까지 적어야 하나를 가리켜요. */
export const seatOf = ({ person, id }: Pick<Runner, 'person' | 'id'>): string => `${person} ${id}`;

/** 시킨 Mac에서 답이 오지 않아요. Nod가 다시 떠서 하던 일을 놓쳤거나, 그 Mac이 프로젝트를 더 맡지 않아요. */
export class LostCall extends Error {
  constructor() {
    super('Mac에서 하던 작업이 중간에 끊겼어요. 다시 시도해 주세요.');
  }
}
