/** 한 사람이 요청 하나에서 결정한 것이에요. */
export interface RequestRecordResponse {
  /** 결정한 사람의 지금 이름이에요. */
  name: string;
  /** 결정할 때 맡고 있던 역할의 이름이에요. */
  roles: string[];
  /** 무엇을 했는지예요. */
  deed: string;
  /** 1970년부터 센 초예요. */
  createdAt: number;
  /** 답한 물음이에요. */
  question?: string;
  /** 물음에 정한 답이나 돌려보내면서 적은 까닭이에요. */
  note?: string;
  /** 지금은 따르지 않는 결정이면 그 까닭이에요. */
  outdated?: string;
}
