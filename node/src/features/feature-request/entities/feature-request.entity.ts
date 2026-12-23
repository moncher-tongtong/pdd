/** 컨펌한 아이디어예요. 여기서부터 PRD를 써요. */
export interface FeatureRequest {
  /** 아이디어의 id와 같아요. */
  id: string;
  label: string;
  /** 아이디어와 컨펌한 정리, 올린 사람이 남긴 의견이에요. */
  idea: string;
  /** 참고할 Figma 화면의 주소예요. */
  figma?: string;
  /** 확인을 통과하면 사람의 승인을 기다리지 않고 배포해요. */
  deployNow: boolean;
  /** 1970년부터 센 초예요. */
  createdAt: number;
}
