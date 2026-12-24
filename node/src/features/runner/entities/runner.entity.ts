/** 프로젝트의 일을 하는 Mac이에요. 한 사람이 여러 대를 쓸 수 있고, `id`는 그 사람의 것끼리만 달라요. */
export interface Runner {
  person: string;
  /** Mac의 PDD가 만든 UUID예요. */
  id: string;
  name: string;
}
