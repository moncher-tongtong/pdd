import type { CodeStructure } from '../../code-structure/entities/code-structure.entity.js';
import type { Prd } from '../../request-prd/entities/request-prd.entity.js';

/** 요청마다 앱 저장소의 사본을 따로 두고 그 안에서 만들어요. 사람이 쓰는 폴더는 건드리지 않아요. */
export abstract class AppWorkspace {
  /** 사본을 마련하고 그 폴더를 돌려줘요. 만들던 사본이 있으면 그사이 바뀐 `main`을 합쳐서 이어 써요. */
  abstract open(requestId: string, prd: Prd, signal: AbortSignal): Promise<string>;
  /** 사본에서 바뀐 것을 모두 커밋해요. */
  abstract commit(requestId: string, message: string, signal: AbortSignal): Promise<void>;
  /** 앱의 검사를 돌려요. 걸리면 고칠 것을 `problem`으로, 통과하면 읽은 구조를 돌려줘요. */
  abstract check(requestId: string, signal: AbortSignal): Promise<{ problem: string } | CodeStructure>;
  abstract branch(requestId: string): string;
}
