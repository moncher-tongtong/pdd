/** 서버를 띄우는 프로그램이 정해 주는 것이에요. */
export class Settings {
  constructor(
    /** 사람과 모든 프로젝트의 데이터를 두는 폴더예요. */
    readonly data: string,
    /** 앱이 서버를 부르고, GitHub이 로그인한 사람을 돌려보내는 주소예요. */
    readonly url: string,
    /** `web`은 사람이 로그인하는 곳이고, `api`는 그 사람이 누구인지 묻는 곳이에요. */
    readonly github: {
      readonly id: string;
      readonly secret: string;
      readonly web: string;
      readonly api: string;
    },
  ) {}
}
