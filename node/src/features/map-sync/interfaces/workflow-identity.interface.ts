/** CI를 돌린 저장소와 브랜치예요. */
export interface Workflow {
  /** `소유자/이름`이에요. */
  repository: string;
  /** `refs/heads/main`처럼 적어요. */
  ref: string;
}

/** CI가 보낸 토큰이 어느 저장소의 것인지 알아봐요. */
export abstract class WorkflowIdentity {
  /** 이 서버에 보내라고 내준 토큰이 아니면 없어요. */
  abstract workflowOf(token: string): Promise<Workflow | undefined>;
}
