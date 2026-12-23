import type { Place } from '../../product-definition/entities/product-definition.entity.js';

/** 아이디어로 의견을 모으지 않고 바로 시작할 작업이에요. */
export interface DirectWork {
  label: string;
  /** 무엇을 할지예요. 나머지는 에이전트와 이야기하며 정해요. */
  body: string;
  /** 참고할 Figma 화면의 주소예요. */
  figma?: string;
  /** 맵에서 고르고 적었으면 그 자리예요. */
  place?: Place;
}
