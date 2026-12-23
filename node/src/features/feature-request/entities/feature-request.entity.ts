import type { NamedPlace } from '../../product-definition/entities/product-definition.entity.js';

/** 컨펌한 아이디어나 바로 시작한 작업이에요. 여기서부터 PRD를 써요. */
export interface FeatureRequest {
  /** 아이디어에서 나왔으면 그 id와 같아요. */
  id: string;
  label: string;
  /** 처음 적은 말이에요. 아이디어에서 나왔으면 컨펌한 정리와 올린 사람이 남긴 의견도 있어요. */
  idea: string;
  /** 아이디어 없이 바로 시작했는지예요. */
  direct: boolean;
  /** 아이디어를 올렸거나 바로 시작한 사람의 id예요. */
  author: string;
  /** PRD를 확정하는 사람의 id예요. */
  participants: string[];
  /** 바로 시작하면서 맵에서 고른 자리예요. */
  place?: NamedPlace;
  /** 참고할 Figma 화면의 주소예요. */
  figma?: string;
  /** 확인을 통과하면 사람의 승인을 기다리지 않고 배포해요. */
  deployNow: boolean;
  /** 1970년부터 센 초예요. */
  createdAt: number;
}
