import { Injectable } from '@nestjs/common';
import { Place } from '../../place.js';
import { attempt } from '../../utils/attempt.util.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import { REMOTE_FLAG_STATES } from './constants/remote-flag.constant.js';
import { FlagSource } from './interfaces/flag-source.interface.js';
import type { FlagState, FlagsResponse } from './interfaces/remote-flag-response.interface.js';

/** 코드에 있는 플래그를 원격 설정에 물어요. 물을 때마다 원격을 읽고 들고 있지 않아요. */
@Injectable()
export class RemoteFlagService {
  constructor(
    private readonly codeStructureService: CodeStructureService,
    private readonly flagSource: FlagSource,
    private readonly place: Place,
    private readonly featureSwitchService: FeatureSwitchService,
  ) {}

  async read(): Promise<FlagsResponse> {
    const keys = (this.codeStructureService.find()?.flags ?? []).map((flag) => flag.key);
    const off = this.featureSwitchService.blocked('signals', this.place.organization);
    const notes = off ? [off] : [];
    const remote = off ? undefined : await attempt(notes, '플래그를', () => this.flagSource.read());
    const strange = Object.entries(remote ?? {}).filter(([, state]) => !REMOTE_FLAG_STATES.includes(state));
    if (strange.length) {
      notes.push(
        `플래그 서비스에서 알 수 없는 플래그 값을 받았어요 (${strange.map(([key, state]) => `${key}: ${String(state)}`).join(', ')})`,
      );
    }
    const state = (key: string): FlagState => {
      if (!remote) return 'unknown';
      if (!(key in remote)) return 'missing';
      return REMOTE_FLAG_STATES.includes(remote[key]) ? remote[key] : 'unknown';
    };
    return {
      flags: keys.map((key) => ({ key, state: state(key) })),
      stale: Object.keys(remote ?? {}).filter((key) => !keys.includes(key)),
      notes,
    };
  }
}
