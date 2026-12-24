import type { CodeStructure } from '../../code-structure/entities/code-structure.entity.js';
import type { Prd } from '../../request-prd/entities/request-prd.entity.js';
import type { ChangeRange, FileChange } from '../entities/request-build.entity.js';

/** 사본의 제품 정의와 코드 구조예요. 합치면 앱의 맵이 돼요. */
export interface MappedCopy {
  definition: unknown;
  structure: CodeStructure;
}

/** 요청마다 앱 저장소의 사본을 따로 두고 그 안에서 만들어요. 사람이 쓰는 폴더는 건드리지 않아요. */
export abstract class AppWorkspace {
  /** 앱이 스스로 막아 둔 경로예요. 앱의 `mise.toml`에 적혀 있어요. */
  abstract locked(): Promise<string[]>;
  /**
   * 사본을 마련하고 그 폴더를 돌려줘요. 만들던 사본이 있으면 그사이 바뀐 `main`을 합쳐서 이어 쓰고, `locked`는
   * `main`의 것으로 되돌려요. 합치다 부딪힌 파일은 `clashed`로 돌려줘요. `prepare`는 도구를 갖춘 사본에 에이전트가 쓸
   * 것을 깔아요.
   */
  abstract open(
    requestId: string,
    prd: Prd,
    locked: readonly string[],
    prepare: (folder: string) => Promise<void>,
    signal: AbortSignal,
  ): Promise<{ folder: string; clashed: string[] }>;
  /** 사본을 마련한 뒤로 `locked`에서 바뀐 것을 되돌리고, 되돌린 파일을 돌려줘요. */
  abstract restore(requestId: string, locked: readonly string[], signal: AbortSignal): Promise<string[]>;
  /** 사본에서 바뀐 것을 모두 커밋해요. */
  abstract commit(requestId: string, message: string, signal: AbortSignal): Promise<void>;
  /** 앱의 검사를 돌려요. 걸리면 고칠 것을 `problem`으로, 통과하면 읽은 것을 돌려줘요. */
  abstract check(requestId: string, signal: AbortSignal): Promise<{ problem: string } | MappedCopy>;
  /** `rules` 가운데 검사가 화면의 이미지를 남기지 않은 규칙이에요. 이미지를 남기지 않는 앱이면 비어 있어요. */
  abstract unseen(requestId: string, rules: string[]): Promise<string[]>;
  /** 규칙 `rule`이 보이는 화면을 찍은 PNG예요. */
  abstract shot(requestId: string, rule: string): Promise<Buffer | undefined>;
  /** 제품 정의는 사본의 마지막 커밋에서, 코드 구조는 사본의 파일에서 읽어요. */
  abstract map(requestId: string, signal: AbortSignal): Promise<MappedCopy>;
  /**
   * 검사를 통과한 커밋 `checked`를 앱의 `main`에 합치고, 맵이 읽을 테스트 결과도 앱으로 옮겨요. 합치지 못하면
   * 까닭을 던져요.
   *
   * 그 뒤에 `main`이나 사본이 바뀌었으면 검사하지 않은 조합이 되니 합치지 않고 `false`를 돌려줘요. 이미 `main`에
   * 들어가 있으면 `true`예요. 옮기기 시작한 뒤에는 멈추라고 해도 끝까지 옮겨요.
   */
  abstract merge(requestId: string, checked: string, signal: AbortSignal): Promise<boolean>;
  /** 아직 `main`에 없는 것의 범위예요. */
  abstract range(requestId: string, signal: AbortSignal): Promise<ChangeRange>;
  abstract changes(range: ChangeRange): Promise<FileChange[]>;
  /** 사본과 거기서 만들던 것을 지워요. 사본을 만든 적이 없으면 아무 일도 하지 않아요. */
  abstract discard(requestId: string): Promise<void>;
  abstract branch(requestId: string): string;
}
