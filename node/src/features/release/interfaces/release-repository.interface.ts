import type {
  AppServer,
  Press,
  Release,
  ReleaseItem,
  ReleaseLane,
  ReleaseSetting,
  ReleaseStage,
  StoreLook,
} from '../entities/release.entity.js';

/** 새로 올릴 것이에요. */
export type NewBuild = Pick<Release, 'lane' | 'version' | 'build' | 'commit'>;

export abstract class ReleaseRepository {
  /** 누가 바꿨는지와 함께 쌓아요. 앞의 것은 지우지 않아요. */
  abstract addSetting(setting: ReleaseSetting, author: string): void;
  abstract setting(): ReleaseSetting | undefined;
  abstract keepLook(look: StoreLook): void;
  abstract look(): StoreLook | undefined;
  /** 다음 배포를 기다리는 것에 더해요. 누른 사람이 없으면 `press`를 비워요. */
  abstract enqueue(
    item: Pick<ReleaseItem, 'build' | 'requestId'>,
    press?: Pick<Press, 'member' | 'roles'>,
  ): void;
  /** 이 요청의 배포를 누른 사람이에요. 합치자마자 스스로 나간 것은 없어요. */
  abstract presses(requestId: string): Press[];
  abstract dequeue(build: number): void;
  /** 어느 배포에도 들지 않은 것이에요. 먼저 누른 것부터예요. */
  abstract queue(): ReleaseItem[];
  /** 아직 나가지 않은 배포예요. */
  abstract current(lane: ReleaseLane): Release | undefined;
  /** 먼저 시작한 것부터예요. */
  abstract list(): Release[];
  /** 이 배포에 든 것이에요. */
  abstract items(release: number): ReleaseItem[];
  /** `items`를 모두 넣어 새로 시작해요. 기다리던 것이 아니면 함께 나가는 것으로 적어요. */
  abstract start(made: NewBuild, items: Pick<ReleaseItem, 'build' | 'requestId'>[]): void;
  /** `items`를 더 넣어 처음부터 다시 내놓아요. */
  abstract restart(
    id: number,
    made: Omit<NewBuild, 'lane'>,
    items: Pick<ReleaseItem, 'build' | 'requestId'>[],
  ): void;
  /** 다음 단계로 넘기거나, `problem`으로 멈춰요. */
  abstract stage(id: number, stage: ReleaseStage, problem?: string): void;
  abstract release(id: number): void;
  abstract addServer(server: AppServer): void;
  /** 지금 떠 있는 서버예요. */
  abstract server(): AppServer | undefined;
}
