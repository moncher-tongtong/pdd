/** 사람이 처음 적는 생각이에요. 자세한 것은 적지 않아요. */
export interface FeatureProposal {
  label: string;
  /** 무엇을 왜 만들고 싶은지예요. */
  idea: string;
  /** 참고할 Figma 화면의 주소예요. */
  figma?: string;
  /** 확인을 통과하면 사람의 승인을 기다리지 않고 배포해요. */
  deployNow: boolean;
}

export interface FeatureRequest extends FeatureProposal {
  id: string;
  /** 1970년부터 센 초예요. */
  createdAt: number;
}
