export interface RequestDeployResponse {
  /** 확인을 통과하면 사람의 승인을 기다리지 않고 배포해요. */
  deployNow: boolean;
  /** 지금 내가 바꿀 수 없는 까닭이에요. */
  blocked?: string;
}
