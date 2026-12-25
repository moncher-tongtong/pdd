import type { ServerPlan } from '../../../utils/server-plan.util.js';
import type { Build, BuildStep, FileChange, Landed, Made } from '../entities/request-build.entity.js';

export abstract class RequestBuildRepository {
  /** 차례를 기다리게 해요. 이미 기다리고 있으면 그 차례 그대로 PRD의 판과 `merges`만 바꿔요. */
  abstract wait(requestId: string, prdVersion: number, merges: boolean): void;
  /** 차례를 기다리는 것을 앞선 것부터 돌려줘요. 요청마다 하나뿐이에요. */
  abstract waiting(): Pick<Build, 'id' | 'requestId' | 'merges'>[];
  /** 기다리던 것을 없던 일로 해요. */
  abstract drop(id: number): void;
  /** 기다리던 것을 앞서 만든 것에서 이어받을 것과 함께 시작한 것으로 적어요. */
  abstract start(id: number, prdVersion: number, from: Pick<Build, 'range' | 'unfixed' | 'wanted'>): void;
  /** 시작했지만 마치지 못한 하나예요. 만들고 있거나, 만들다 서버가 꺼졌어요. */
  abstract unfinished(): Build | undefined;
  /** 사람이 돌려보낸 것을 멈춘 것으로 적어요. 다음에 만드는 것이 여기서 이어받아요. */
  abstract sendBack(
    requestId: string,
    prdVersion: number,
    back: Pick<Build, 'problem' | 'unfixed' | 'wanted'>,
  ): void;
  /** 에이전트에게 고치라고 한 까닭을 바꿔 적어요. 다 고쳤으면 비워요. */
  abstract leave(id: number, unfixed: string): void;
  /** 검사를 통과한 것을 적고, 그 요청에 앞서 적은 파일과 화면은 지워요. */
  abstract pass(build: Pick<Build, 'id' | 'requestId'>, made: Made): void;
  /** 만든 것을 올린 PR의 주소를 적어요. */
  abstract propose(id: number, pull: string): void;
  /** `head`는 합친 `main`의 커밋이고, `serverOnly`는 합친 것이 앱의 서버만 바꿨는지예요. */
  abstract finish(
    id: number,
    end: Pick<Build, 'problem' | 'held' | 'merged' | 'hosting'> &
      Partial<Pick<Landed, 'head' | 'serverOnly'>>,
  ): void;
  /**
   * 합치지 않은 것에서 앞의 사본에만 있는 커밋과 고칠 것을 비우고, 마친 것은 `problem` 때문에 멈춘 것으로 바꿔요.
   *
   * 합치라고 한 것도 처음부터 만드니 사람이 적은 고칠 것을 되돌려 놓고, 만든 것을 다시 보고 합치게 해요.
   */
  abstract remake(problem: string): void;
  abstract addStep(id: number, step: Omit<BuildStep, 'at'>): void;
  /** 그 요청을 만들면서 한 일을 이어서 만든 것까지 모두, 먼저 한 것부터 돌려줘요. */
  abstract steps(requestId: string): BuildStep[];
  /** 한 번이라도 `main`에 합쳤는지예요. */
  abstract merged(requestId: string): boolean;
  /** 먼저 합친 것부터예요. */
  abstract landed(): Landed[];
  /** `main`에 있는 앱의 서버 구성이에요. 구성을 적어 합친 적이 없으면 없어요. */
  abstract hosting(): ServerPlan | undefined;
  /** 마지막으로 시작한 것이에요. 차례를 기다리는 것은 넣지 않아요. */
  abstract latest(requestId: string): Build | undefined;
  /** 마지막으로 검사를 통과한 것에서 바뀐 파일이에요. */
  abstract changes(requestId: string): FileChange[];
  abstract shot(requestId: string, rule: string): Uint8Array | undefined;
}
