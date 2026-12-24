/** 에이전트가 쓰는 폴더예요. */
export interface Folders {
  /** 앱 저장소예요. 에이전트가 고치지 못하는 경로를 여기서 읽어요. */
  app: string;
  /** 대화하고 글을 정리하는 에이전트가 보는 앱이에요. */
  reading: string;
  /** 요청마다의 사본을 모아 두는 폴더예요. */
  copies: string;
}
