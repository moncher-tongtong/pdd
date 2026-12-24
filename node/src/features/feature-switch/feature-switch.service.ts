import { Injectable } from '@nestjs/common';
import { SWITCHES } from './constants/feature-switch.constant.js';
import type { SwitchId } from './entities/feature-switch.entity.js';
import { FeatureSwitchRepository } from './interfaces/feature-switch-repository.interface.js';

/** 운영자가 꺼 둔 기능인지 알려요. 정한 적이 없는 기능은 켜져 있어요. */
@Injectable()
export class FeatureSwitchService {
  constructor(private readonly featureSwitchRepository: FeatureSwitchRepository) {}

  /** 이 조직에서 쓸 수 없는 까닭이에요. 쓸 수 있으면 없어요. */
  blocked(id: SwitchId, organization: string): string | undefined {
    return this.featureSwitchRepository.isOn(id, organization) === false ? SWITCHES[id].off : undefined;
  }
}
