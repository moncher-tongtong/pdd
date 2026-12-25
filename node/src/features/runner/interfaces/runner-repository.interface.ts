import type { Runner } from '../entities/runner.entity.js';

export abstract class RunnerRepository {
  /** 열쇠를 새로 적으면 앞의 열쇠는 쓸 수 없어요. `session`은 열쇠를 만든 로그인이고, 둘 다 해시만 둬요. */
  abstract keep(runner: Runner, pass: { token: string; session: string }): void;
  abstract find(person: string, id: string): Runner | undefined;
  /** 그 열쇠를 가진 Mac이에요. 열쇠를 만든 로그인이 끝났으면 없어요. */
  abstract withToken(hash: string): Runner | undefined;
  /**
   * `person`이 시킨 일을 할 Mac이에요. 없으면 프로젝트의 Mac이에요. 보관했거나 Mac을 끊었거나, Mac을 이은 사람이 프로젝트에서
   * 나갔으면 없어요.
   *
   * 앱이 GitHub에 없으면 누가 시켜도 프로젝트의 Mac이 해요. `signedIn`은 그 Mac의 열쇠를 만든 로그인이 살아 있는지이고,
   * `repository`는 프로젝트의 GitHub 저장소예요.
   */
  abstract linked(
    project: string,
    person?: string,
  ): (Runner & { signedIn: boolean; repository?: string }) | undefined;
  /** 이 Mac의 주인이 프로젝트에서 시킨 일을 이 Mac이 하게 해요. */
  abstract join(project: string, runner: Pick<Runner, 'person' | 'id'>): void;
  abstract leave(project: string, person: string): void;
  /** 이 Mac이 맡은 프로젝트의 id예요. */
  abstract projectsOf(runner: Runner): string[];
}
