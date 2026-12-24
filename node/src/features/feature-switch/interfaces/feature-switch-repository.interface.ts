import type { SwitchId } from '../entities/feature-switch.entity.js';

/** 운영자가 끄고 켠 기능이에요. 바꾸는 것은 기록과 함께 적어야 해서 운영자의 저장소가 해요. */
export abstract class FeatureSwitchRepository {
  /** 조직에 따로 정한 것이 없으면 모두에게 정한 것이고, 그것도 없으면 `undefined`예요. */
  abstract isOn(id: SwitchId, organization: string): boolean | undefined;
}
